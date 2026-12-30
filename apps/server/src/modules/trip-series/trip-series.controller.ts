import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { type TripSeriesParsed, tripSeriesInputSchema } from "@stuttgart/shared/schemas/trip-series";
import { type AuthUser, CompanyAccessGuard, CurrentUser } from "../auth/index.js";
import { draftRef } from "../trip-record-drafts/draft-ref.js";
import { TripSeriesService } from "./trip-series.service.js";

@Controller("companies/:companyId/trip-series")
@UseGuards(CompanyAccessGuard)
export class TripSeriesController {
    constructor(private readonly series: TripSeriesService) {}

    /** All live series, newest first; `?vehicleId=` keeps those with a trip of that vehicle. */
    @Get()
    list(@Param("companyId") companyId: string, @Query("vehicleId") vehicleId?: string) {
        return this.series.list(companyId, vehicleId || undefined);
    }

    @Get("form-defaults")
    formDefaults(@Param("companyId") companyId: string) {
        return this.series.formDefaults(companyId);
    }

    @Get(":id")
    get(@Param("companyId") companyId: string, @Param("id") id: string) {
        return this.series.get(companyId, id);
    }

    /** `?draftId=&draftVersion=` finishes that draft: it's deleted as the record is created. */
    @Post()
    create(
        @Param("companyId") companyId: string,
        @CurrentUser() user: AuthUser,
        @Body({ schema: tripSeriesInputSchema }) body: TripSeriesParsed,
        @Query("draftId") draftId?: string,
        @Query("draftVersion") draftVersion?: string,
    ) {
        return this.series.create(companyId, user, body, draftRef(draftId, draftVersion));
    }

    @Patch(":id")
    update(
        @Param("companyId") companyId: string,
        @Param("id") id: string,
        @CurrentUser() user: AuthUser,
        @Body({ schema: tripSeriesInputSchema }) body: TripSeriesParsed,
    ) {
        return this.series.update(companyId, user, id, body);
    }

    @Post(":id/delete")
    remove(@Param("companyId") companyId: string, @Param("id") id: string, @CurrentUser() user: AuthUser) {
        return this.series.remove(companyId, user, id);
    }
}
