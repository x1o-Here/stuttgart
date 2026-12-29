import { Module } from "@nestjs/common";
import { InvoiceChangesController, NotificationsController } from "./invoice-changes.controller.js";
import { InvoiceChangesService } from "./invoice-changes.service.js";
import { InvoiceNumbersController, SalesController } from "./sales.controller.js";
import { SalesService } from "./sales.service.js";

@Module({
    controllers: [InvoiceNumbersController, SalesController, InvoiceChangesController, NotificationsController],
    providers: [SalesService, InvoiceChangesService],
})
export class SalesModule {}
