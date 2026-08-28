CREATE TYPE "public"."estado_pedido" AS ENUM('pendiente', 'reportada', 'verificada', 'anulada');--> statement-breakpoint
CREATE TYPE "public"."metodo_pago" AS ENUM('efectivo', 'transferencia');--> statement-breakpoint
CREATE TYPE "public"."origen_pedido" AS ENUM('autoservicio', 'mostrador');--> statement-breakpoint
CREATE TABLE "categorias" (
	"id" serial PRIMARY KEY NOT NULL,
	"nombre" varchar(40) NOT NULL,
	"descripcion" text,
	"orden" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "categorias_nombre_unique" UNIQUE("nombre")
);
--> statement-breakpoint
CREATE TABLE "config" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"nombre_vendedora" varchar(60) DEFAULT 'Mara' NOT NULL,
	"celular_nequi" varchar(20) DEFAULT '' NOT NULL,
	"instruccion_efectivo" text DEFAULT 'Deja la plata en la cajita de las monedas.' NOT NULL,
	"mensaje_plantilla" text DEFAULT '' NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "config_fila_unica" CHECK ("config"."id" = 1)
);
--> statement-breakpoint
CREATE TABLE "pedido_lineas" (
	"id" serial PRIMARY KEY NOT NULL,
	"pedido_id" integer NOT NULL,
	"producto_id" integer NOT NULL,
	"nombre" varchar(80) NOT NULL,
	"precio_unit" integer NOT NULL,
	"cantidad" integer NOT NULL,
	CONSTRAINT "cantidad_positiva" CHECK ("pedido_lineas"."cantidad" > 0),
	CONSTRAINT "precio_unit_positivo" CHECK ("pedido_lineas"."precio_unit" > 0)
);
--> statement-breakpoint
CREATE TABLE "pedidos" (
	"id" serial PRIMARY KEY NOT NULL,
	"codigo" varchar(6) NOT NULL,
	"estado" "estado_pedido" DEFAULT 'pendiente' NOT NULL,
	"origen" "origen_pedido" DEFAULT 'autoservicio' NOT NULL,
	"metodo_pago" "metodo_pago",
	"total" integer NOT NULL,
	"ip_hash" varchar(64),
	"nota" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"reportado_en" timestamp with time zone,
	"verificado_en" timestamp with time zone,
	CONSTRAINT "pedidos_codigo_unique" UNIQUE("codigo"),
	CONSTRAINT "total_no_negativo" CHECK ("pedidos"."total" >= 0)
);
--> statement-breakpoint
CREATE TABLE "productos" (
	"id" serial PRIMARY KEY NOT NULL,
	"nombre" varchar(80) NOT NULL,
	"emoji" varchar(8),
	"descripcion" varchar(200),
	"precio" integer NOT NULL,
	"categoria" varchar(40),
	"orden" integer DEFAULT 0 NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "precio_positivo" CHECK ("productos"."precio" > 0)
);
--> statement-breakpoint
CREATE TABLE "usuarios" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" varchar(160) NOT NULL,
	"nombre" varchar(60) NOT NULL,
	"hash_clave" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "usuarios_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "pedido_lineas" ADD CONSTRAINT "pedido_lineas_pedido_id_pedidos_id_fk" FOREIGN KEY ("pedido_id") REFERENCES "public"."pedidos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pedido_lineas" ADD CONSTRAINT "pedido_lineas_producto_id_productos_id_fk" FOREIGN KEY ("producto_id") REFERENCES "public"."productos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pedido_lineas_pedido_idx" ON "pedido_lineas" USING btree ("pedido_id");--> statement-breakpoint
CREATE INDEX "pedido_lineas_producto_idx" ON "pedido_lineas" USING btree ("producto_id");--> statement-breakpoint
CREATE INDEX "pedidos_creado_idx" ON "pedidos" USING btree ("creado_en");--> statement-breakpoint
CREATE INDEX "pedidos_estado_creado_idx" ON "pedidos" USING btree ("estado","creado_en");--> statement-breakpoint
CREATE INDEX "pedidos_ip_creado_idx" ON "pedidos" USING btree ("ip_hash","creado_en");--> statement-breakpoint
CREATE INDEX "productos_activo_orden_idx" ON "productos" USING btree ("activo","orden");