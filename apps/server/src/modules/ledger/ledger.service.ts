import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { isManagedAccount, isProtectedAccountType } from "@stuttgart/shared/constants/client-account";
import { hasRestrictedTags, RESTRICTED_TAGS } from "@stuttgart/shared/helpers/transaction-tags";
import type { AccountCreate, AccountUpdate, TransactionInput } from "@stuttgart/shared/schemas/ledger";
import type { Transaction } from "../../generated/prisma/client.js";
import { PrismaService } from "../../infra/prisma/prisma.service.js";
import { audit, type Tx } from "../audit/audit.js";
import type { AuthUser } from "../auth/index.js";
import { findTransactionOrThrow, post, resolveLookupIds } from "./ledger.primitives.js";
import { DOCUMENT_ENTRY_TAGS, INVOICE_ENTRY_TAGS } from "./party-postings.js";

type ParsedTransaction = Omit<TransactionInput, "date" | "amount" | "vehicle" | "voucherNo"> & {
    date: Date;
    amount: number;
    vehicle: string;
    voucherNo: number;
};

@Injectable()
export class LedgerService {
    constructor(private readonly prisma: PrismaService) {}

    /** Was add-account-dialog.tsx. The opening balance is the initial balance. */
    createAccount(companyId: string, user: AuthUser, input: AccountCreate) {
        return this.prisma.$transaction(async (tx) => {
            const type = await this.accountType(tx, companyId, input.accountType);
            const balance = Number(input.balance ?? 0);
            const account = await tx.account.create({
                data: { companyId, name: input.name.trim(), accountTypeId: type.id, initialBalance: balance, balance },
            });
            await audit(tx, {
                userId: user.uid,
                companyId,
                action: "create",
                description: `Account created: ${account.name}`,
                entityId: account.id,
            });
            return { id: account.id };
        });
    }

    /** Renames an account created by hand, or moves it to another type. */
    updateAccount(companyId: string, user: AuthUser, id: string, input: AccountUpdate) {
        return this.prisma.$transaction(async (tx) => {
            const account = await tx.account.findFirst({
                where: { id, companyId, entityStatus: true },
                include: { accountType: true },
            });
            if (!account) throw new NotFoundException("Account not found");
            if (isManagedAccount({ ...account, accountType: account.accountType.name })) {
                throw new BadRequestException("The app sets this account's name and type, so they can't be changed here.");
            }
            const type = await this.accountType(tx, companyId, input.accountType);
            if (type.id !== account.accountTypeId && isProtectedAccountType(type)) {
                throw new BadRequestException(`Only the app adds accounts to the type "${type.name}". Choose another type.`);
            }
            if (isManagedAccount({ name: input.name })) {
                throw new BadRequestException(`"${input.name}" is the name of an account the app uses. Choose another name.`);
            }
            const changes = [
                ...(input.name !== account.name ? [`renamed to ${input.name}`] : []),
                ...(type.id !== account.accountTypeId ? [`type changed from ${account.accountType.name} to ${type.name}`] : []),
            ];
            if (changes.length === 0) return { id };
            await tx.account.update({ where: { id }, data: { name: input.name, accountTypeId: type.id } });
            await audit(tx, {
                userId: user.uid,
                companyId,
                action: "update",
                description: `Account ${account.name} ${changes.join(", ")}`,
                entityId: id,
            });
            return { id };
        });
    }

    /**
     * One above the highest voucher number in use. Corrected and deleted entries
     * don't count, so fixing a mistyped number also fixes the suggestion.
     */
    async nextVoucherNo(companyId: string) {
        const { _max } = await this.prisma.transaction.aggregate({
            where: { companyId, NOT: { tags: { hasSome: [...RESTRICTED_TAGS] } } },
            _max: { voucherNo: true },
        });
        return { voucherNo: (_max.voucherNo ?? 0) + 1 };
    }

    /** Was add-transaction-dialog.tsx. */
    createTransaction(companyId: string, user: AuthUser, input: ParsedTransaction) {
        return this.prisma.$transaction(async (tx) => {
            const row = await this.postFromForm(tx, companyId, input);
            await audit(tx, {
                userId: user.uid,
                companyId,
                action: "create",
                description: "Transaction added",
                entityId: row.id,
            });
            return { id: row.id };
        });
    }

    /**
     * Was the edit flow in transaction-actions.tsx: the original is never
     * changed. It is tagged "corrected", a reversal entry cancels it out, and
     * the corrected entry is posted, so the ledger keeps a full history.
     */
    correctTransaction(companyId: string, user: AuthUser, id: string, input: ParsedTransaction) {
        return this.prisma.$transaction(async (tx) => {
            const original = await this.editable(tx, companyId, id);
            const now = Date.now();
            await this.reverse(tx, original, "corrected", new Date(now));
            const corrected = await this.postFromForm(tx, companyId, input, new Date(now + 500));
            await audit(tx, {
                userId: user.uid,
                companyId,
                action: "update-with-reversal",
                description: "Transaction reversed and updated",
                entityId: corrected.id,
            });
            return { id: corrected.id };
        });
    }

    /** Was the delete flow in transaction-actions.tsx: tag "deleted" + reversal entry. */
    deleteTransaction(companyId: string, user: AuthUser, id: string) {
        return this.prisma.$transaction(async (tx) => {
            const original = await this.editable(tx, companyId, id);
            const reversal = await this.reverse(tx, original, "deleted", new Date());
            await tx.auditLog.create({
                data: {
                    userId: user.uid,
                    companyId,
                    action: "delete",
                    description: "Transaction deleted and reversed",
                    entityId: reversal.id,
                    entityStatus: false,
                },
            });
            return { id: reversal.id };
        });
    }

    // ── helpers ──────────────────────────────────────────────────────────

    private async accountType(tx: Tx, companyId: string, name: string) {
        const type = await tx.accountType.findFirst({
            where: { companyId, entityStatus: true, name: { equals: name.trim(), mode: "insensitive" } },
        });
        if (!type) throw new BadRequestException(`Account type "${name}" doesn't exist.`);
        return type;
    }

    private async editable(tx: Tx, companyId: string, id: string) {
        const original = await findTransactionOrThrow(tx, companyId, id);
        if (hasRestrictedTags(original.tags)) {
            throw new BadRequestException("This entry was already corrected, deleted or is a reversal.");
        }
        if (original.tags.some((tag) => INVOICE_ENTRY_TAGS.includes(tag))) {
            throw new BadRequestException("This entry belongs to an invoice. Edit or delete the invoice instead.");
        }
        if (original.tags.some((tag) => DOCUMENT_ENTRY_TAGS.includes(tag))) {
            throw new BadRequestException("This entry belongs to a running chart. Edit or delete the running chart instead.");
        }
        const payment = await tx.transaction.findUniqueOrThrow({
            where: { id },
            select: {
                invoicePayment: { select: { id: true } },
                supplierPayment: { select: { id: true } },
                vatPayment: { select: { id: true } },
            },
        });
        if (payment.invoicePayment || payment.supplierPayment) {
            throw new BadRequestException("This entry belongs to a payment. Edit or delete the payment on its invoice instead.");
        }
        if (payment.vatPayment) {
            throw new BadRequestException("This entry belongs to a VAT payment. Delete the payment in Reports → VAT instead.");
        }
        return original;
    }

    private async postFromForm(tx: Tx, companyId: string, input: ParsedTransaction, createdAt?: Date) {
        const { departmentId, vehicleId } = await resolveLookupIds(tx, companyId, input.department, input.vehicle);
        return post(tx, {
            companyId,
            date: input.date,
            amount: input.amount,
            description: input.description,
            voucherNo: input.voucherNo,
            creditAccountId: input.creditingAccount,
            debitAccountId: input.debitingAccount,
            departmentId,
            vehicleId,
            createdAt,
        });
    }

    /** Posts the mirror image of `original` and tags the original. */
    private async reverse(tx: Tx, original: Transaction, tag: "corrected" | "deleted", createdAt: Date) {
        await tx.transaction.update({
            where: { id: original.id },
            data: { tags: [...new Set([...original.tags, tag])] },
        });
        return post(tx, {
            companyId: original.companyId,
            date: original.date,
            amount: Number(original.amount),
            description: `Reversal: ${original.description}`,
            voucherNo: original.voucherNo,
            debitAccountId: original.creditAccountId,
            creditAccountId: original.debitAccountId,
            departmentId: original.departmentId,
            vehicleId: original.vehicleId,
            tags: ["reversal"],
            createdAt,
        });
    }
}
