import { Module } from "@nestjs/common";
import { TripRecordDraftsController } from "./trip-record-drafts.controller.js";
import { TripRecordDraftsService } from "./trip-record-drafts.service.js";

@Module({ controllers: [TripRecordDraftsController], providers: [TripRecordDraftsService] })
export class TripRecordDraftsModule {}
