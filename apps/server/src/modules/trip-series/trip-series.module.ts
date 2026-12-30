import { Module } from "@nestjs/common";
import { TripSeriesController } from "./trip-series.controller.js";
import { TripSeriesService } from "./trip-series.service.js";

@Module({ controllers: [TripSeriesController], providers: [TripSeriesService] })
export class TripSeriesModule {}
