ALTER TABLE "pedido_lineas" ADD COLUMN "costo_unit" integer;--> statement-breakpoint
ALTER TABLE "productos" ADD COLUMN "costo" integer;--> statement-breakpoint
ALTER TABLE "pedido_lineas" ADD CONSTRAINT "costo_unit_no_negativo" CHECK ("pedido_lineas"."costo_unit" is null or "pedido_lineas"."costo_unit" >= 0);--> statement-breakpoint
ALTER TABLE "productos" ADD CONSTRAINT "costo_no_negativo" CHECK ("productos"."costo" is null or "productos"."costo" >= 0);