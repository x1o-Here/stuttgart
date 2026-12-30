import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import {
    type TripRecordDraftInput,
    type TripRecordDraftUpdate,
    tripRecordDraftInputSchema,
    tripRecordDraftUpdateSchema,
} from "@stuttgart/shared/schemas/trip-record-drafts";
import { type AuthUser, CompanyAccessGuard, CurrentUser } from "../auth/index.js";
import { TripRecordDraftsService } from "./trip-record-drafts.service.js";

@Controller("companies/:companyId/trip-record-drafts")
@UseGuards(CompanyAccessGuard)
export class TripRecordDraftsController {
    constructor(private readonly drafts: TripRecordDraftsService) {}

    /** The company's drafts, last saved first; `?vehicleId=` keeps those naming that vehicle. */
    @Get()
    list(@Param("companyId") companyId: string, @Query("vehicleId") vehicleId?: string) {
        return this.drafts.list(companyId, vehicleId || undefined);
    }

    @Get(":id")
    get(@Param("companyId") companyId: string, @Param("id") id: string) {
        return this.drafts.get(companyId, id);
    }

    @Post()
    create(
        @Param("companyId") companyId: string,
        @CurrentUser() user: AuthUser,
        @Body({ schema: tripRecordDraftInputSchema }) body: TripRecordDraftInput,
    ) {
        return this.drafts.create(companyId, user, body);
    }

    @Patch(":id")
    update(
        @Param("companyId") companyId: string,
        @Param("id") id: string,
        @CurrentUser() user: AuthUser,
        @Body({ schema: tripRecordDraftUpdateSchema }) body: TripRecordDraftUpdate,
    ) {
        return this.drafts.update(companyId, user, id, body);
    }

    @Post(":id/delete")
    remove(@Param("companyId") companyId: string, @Param("id") id: string, @CurrentUser() user: AuthUser) {
        return this.drafts.remove(companyId, user, id);
    }
}
