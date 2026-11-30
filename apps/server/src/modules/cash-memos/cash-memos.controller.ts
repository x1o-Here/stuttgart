import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { type CashMemoParsed, cashMemoInputSchema } from "@stuttgart/shared/schemas/cash-memos";
import { type AuthUser, CompanyAccessGuard, CurrentUser } from "../auth/index.js";
import { CashMemosService } from "./cash-memos.service.js";

@Controller("companies/:companyId/cash-memos")
@UseGuards(CompanyAccessGuard)
export class CashMemosController {
    constructor(private readonly memos: CashMemosService) {}

    /** Live cash memos, newest first; `?clientId=` and `?status=draft|invoiced` narrow it. */
    @Get()
    list(
        @Param("companyId") companyId: string,
        @Query("clientId") clientId?: string,
        @Query("status") status?: string,
    ) {
        return this.memos.list(companyId, {
            clientId: clientId || undefined,
            status: status === "draft" || status === "invoiced" ? status : undefined,
        });
    }

    /** The next free bill no. */
    @Get("form-defaults")
    formDefaults(@Param("companyId") companyId: string) {
        return this.memos.formDefaults(companyId);
    }

    @Get(":id")
    get(@Param("companyId") companyId: string, @Param("id") id: string) {
        return this.memos.get(companyId, id);
    }

    @Post()
    create(
        @Param("companyId") companyId: string,
        @CurrentUser() user: AuthUser,
        @Body({ schema: cashMemoInputSchema }) body: CashMemoParsed,
    ) {
        return this.memos.create(companyId, user, body);
    }

    @Patch(":id")
    update(
        @Param("companyId") companyId: string,
        @Param("id") id: string,
        @CurrentUser() user: AuthUser,
        @Body({ schema: cashMemoInputSchema }) body: CashMemoParsed,
    ) {
        return this.memos.update(companyId, user, id, body);
    }

    /** Hides the memo and puts its trips back to draft. */
    @Post(":id/delete")
    remove(@Param("companyId") companyId: string, @Param("id") id: string, @CurrentUser() user: AuthUser) {
        return this.memos.remove(companyId, user, id);
    }
}
