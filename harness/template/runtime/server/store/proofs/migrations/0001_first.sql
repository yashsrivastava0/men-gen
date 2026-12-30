-- Made by code from the app model. Never edit it after it ran; write a new one.
CREATE TABLE "Box" (
  "id" text COLLATE "C" PRIMARY KEY,
  "move" text COLLATE "C" NOT NULL,
  "number" bigint NOT NULL,
  "state" text COLLATE "C" NOT NULL,
  "_extra" jsonb
);
CREATE TABLE "Invitation" (
  "id" text COLLATE "C" PRIMARY KEY,
  "move" text COLLATE "C" NOT NULL,
  "state" text COLLATE "C" NOT NULL,
  "_extra" jsonb
);
CREATE TABLE "Move" (
  "id" text COLLATE "C" PRIMARY KEY,
  "city" text COLLATE "C",
  "city__key" text COLLATE "C",
  "places" bigint,
  "starter" text COLLATE "C",
  "_extra" jsonb
);
CREATE TABLE "Parent" (
  "id" text COLLATE "C" PRIMARY KEY,
  "move" text COLLATE "C",
  "name" text COLLATE "C" NOT NULL,
  "name__key" text COLLATE "C",
  "_extra" jsonb
);
CREATE TABLE "Task" (
  "id" text COLLATE "C" PRIMARY KEY,
  "at" text COLLATE "C",
  "doer" text COLLATE "C",
  "done_at" timestamptz(0),
  "due_on" date,
  "move" text COLLATE "C" NOT NULL,
  "note" text COLLATE "C",
  "note__key" text COLLATE "C",
  "price" bigint,
  "state" text COLLATE "C" NOT NULL,
  "tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "title" text COLLATE "C" NOT NULL,
  "title__key" text COLLATE "C",
  "_extra" jsonb
);
ALTER TABLE "Box" ADD CONSTRAINT "Box__move_points" FOREIGN KEY ("move") REFERENCES "Move" ("id") DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE "Box" ADD CONSTRAINT "Box__state_known" CHECK ("state" IN ('deleted', 'packed'));
CREATE UNIQUE INDEX "Box__one_move_number" ON "Box" ("move", "number");
CREATE INDEX "Box__by_move" ON "Box" ("move");
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation__move_points" FOREIGN KEY ("move") REFERENCES "Move" ("id") DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation__state_known" CHECK ("state" IN ('closed', 'open'));
CREATE UNIQUE INDEX "Invitation__one_move__fa5d8c" ON "Invitation" ("move") WHERE "state" = 'open';
CREATE INDEX "Invitation__by_move" ON "Invitation" ("move");
ALTER TABLE "Move" ADD CONSTRAINT "Move__starter_points" FOREIGN KEY ("starter") REFERENCES "Parent" ("id") DEFERRABLE INITIALLY DEFERRED;
CREATE INDEX "Move__by_starter" ON "Move" ("starter");
ALTER TABLE "Parent" ADD CONSTRAINT "Parent__move_points" FOREIGN KEY ("move") REFERENCES "Move" ("id") DEFERRABLE INITIALLY DEFERRED;
CREATE UNIQUE INDEX "Parent__one_name" ON "Parent" ("name__key");
CREATE INDEX "Parent__by_move" ON "Parent" ("move");
ALTER TABLE "Task" ADD CONSTRAINT "Task__doer_points" FOREIGN KEY ("doer") REFERENCES "Parent" ("id") DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE "Task" ADD CONSTRAINT "Task__move_points" FOREIGN KEY ("move") REFERENCES "Move" ("id") DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE "Task" ADD CONSTRAINT "Task__state_known" CHECK ("state" IN ('done', 'open'));
CREATE INDEX "Task__by_doer" ON "Task" ("doer");
CREATE INDEX "Task__by_move" ON "Task" ("move");
