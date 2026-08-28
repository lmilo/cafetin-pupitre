ALTER TYPE "public"."metodo_pago" ADD VALUE 'credito';--> statement-breakpoint
ALTER TABLE "config" ADD COLUMN "permite_credito" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "pedidos" ADD COLUMN "deudor_nombre" varchar(80);--> statement-breakpoint
CREATE INDEX "pedidos_metodo_estado_idx" ON "pedidos" USING btree ("metodo_pago","estado");