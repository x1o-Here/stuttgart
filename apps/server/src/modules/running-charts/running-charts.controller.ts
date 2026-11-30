import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { type RunningChartParsed, runningChartInputSchema } from "@stuttgart/shared/schemas/running-charts";
import { type AuthUser, CompanyAccessGuard, CurrentUser } from "../auth/index.js";
import { RunningChartsService } from "./running-charts.service.js";

@Controller("companies/:companyId/running-charts")
@UseGuards(CompanyAccessGuard)
export class RunningChartsController {
    constructor(private readonly charts: RunningChartsService) {}

    /** All live charts, newest first; `?vehicleId=` narrows to one vehicle. */
    @Get()
    list(@Param("companyId") companyId: string, @Query("vehicleId") vehicleId?: string) {
        return this.charts.list(companyId, vehicleId || undefined);
    }

    /**
     * Next serial, the Petty Cash (Main) account (created on first use) and,
     * with `?vehicleId=`, that vehicle's account.
     */
    @Get("form-defaults")
    formDefaults(
        @Param("companyId") companyId: string,
        @CurrentUser() user: AuthUser,
        @Query("vehicleId") vehicleId?: string,
    ) {
        return this.charts.formDefaults(companyId, user, vehicleId || undefined);
    }

    /** Charts of `vehicleId` with trips a cash memo can take (draft, or already on `cashMemoId`). */
    @Get("assignable")
    assignable(
        @Param("companyId") companyId: string,
        @Query("vehicleId") vehicleId: string,
        @Query("cashMemoId") cashMemoId?: string,
    ) {
        return this.charts.assignable(companyId, vehicleId ?? "", cashMemoId || undefined);
    }

    @Get(":id")
    get(@Param("companyId") companyId: string, @Param("id") id: string) {
        return this.charts.get(companyId, id);
    }

    @Post()
    create(
        @Param("companyId") companyId: string,
        @CurrentUser() user: AuthUser,
        @Body({ schema: runningChartInputSchema }) body: RunningChartParsed,
    ) {
        return this.charts.create(companyId, user, body);
    }

    @Patch(":id")
    update(
        @Param("companyId") companyId: string,
        @Param("id") id: string,
        @CurrentUser() user: AuthUser,
        @Body({ schema: runningChartInputSchema }) body: RunningChartParsed,
    ) {
        return this.charts.update(companyId, user, id, body);
    }

    @Post(":id/delete")
    remove(@Param("companyId") companyId: string, @Param("id") id: string, @CurrentUser() user: AuthUser) {
        return this.charts.remove(companyId, user, id);
    }
}
