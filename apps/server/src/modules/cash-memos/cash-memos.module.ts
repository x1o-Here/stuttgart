import { Module } from "@nestjs/common";
import { CashMemosController } from "./cash-memos.controller.js";
import { CashMemosService } from "./cash-memos.service.js";

@Module({ controllers: [CashMemosController], providers: [CashMemosService] })
export class CashMemosModule {}
