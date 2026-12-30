import { Controller, Get, Param, Query, UseGuards } from "@nestjs/common";
import { CompanyAccessGuard } from "../auth/index.js";
import { TripsService } from "./trips.service.js";

@Controller("companies/:companyId/trips")
@UseGuards(CompanyAccessGuard)
export class TripsController {
    constructor(private readonly trips: TripsService) {}

    /** Trip records with trips of `vehicleId` a cash memo can take (draft, or already on `cashMemoId`). */
    @Get("assignable")
    assignable(
        @Param("companyId") companyId: string,
        @Query("vehicleId") vehicleId: string,
        @Query("cashMemoId") cashMemoId?: string,
    ) {
        return this.trips.assignable(companyId, vehicleId ?? "", cashMemoId || undefined);
    }
}
