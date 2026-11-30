import { Module } from "@nestjs/common";
import { RunningChartsController } from "./running-charts.controller.js";
import { RunningChartsService } from "./running-charts.service.js";

@Module({ controllers: [RunningChartsController], providers: [RunningChartsService] })
export class RunningChartsModule {}
