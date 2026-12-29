import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from "@nestjs/common";
import {
    type InvoiceChangeDecision,
    invoiceChangeDecisionSchema,
    type InvoiceChangeRequestInput,
    invoiceChangeRequestSchema,
} from "@stuttgart/shared/schemas/invoice-changes";
import { type AuthUser, CompanyAccessGuard, CurrentUser, Roles } from "../auth/index.js";
import { InvoiceChangesService } from "./invoice-changes.service.js";

/** Asking to change a paid invoice, and answering. */
@Controller("companies/:companyId")
@UseGuards(CompanyAccessGuard)
export class InvoiceChangesController {
    constructor(private readonly changes: InvoiceChangesService) {}

    @Get("invoices/:invoiceId/change-access")
    access(
        @Param("companyId") companyId: string,
        @Param("invoiceId") invoiceId: string,
        @CurrentUser() user: AuthUser,
    ) {
        return this.changes.access(companyId, user, invoiceId);
    }

    @Post("invoices/:invoiceId/change-requests")
    @Roles("admin", "manager", "general")
    request(
        @Param("companyId") companyId: string,
        @Param("invoiceId") invoiceId: string,
        @CurrentUser() user: AuthUser,
        @Body({ schema: invoiceChangeRequestSchema }) body: InvoiceChangeRequestInput,
    ) {
        return this.changes.request(companyId, user, invoiceId, body.reason);
    }

    @Post("invoice-change-requests/:id/decide")
    @HttpCode(200)
    @Roles("admin", "manager")
    decide(
        @Param("companyId") companyId: string,
        @Param("id") id: string,
        @CurrentUser() user: AuthUser,
        @Body({ schema: invoiceChangeDecisionSchema }) body: InvoiceChangeDecision,
    ) {
        return this.changes.decide(companyId, user, id, body);
    }
}

/** The signed-in user's Notifications page, across all their companies. */
@Controller("notifications")
export class NotificationsController {
    constructor(private readonly changes: InvoiceChangesService) {}

    @Get()
    list(@CurrentUser() user: AuthUser) {
        return this.changes.notifications(user);
    }

    @Post("seen")
    @HttpCode(204)
    seen(@CurrentUser() user: AuthUser) {
        return this.changes.markSeen(user);
    }
}
