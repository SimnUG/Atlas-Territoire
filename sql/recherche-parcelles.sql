-- Schéma de travail isolé du reste d'Atlas. À exécuter sur une base
-- PostgreSQL disposant de PostGIS. Aucun compte, nom de propriétaire ni
-- coordonnées de contact n'est importé.
BEGIN;
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE SCHEMA IF NOT EXISTS atlas_foncier;
CREATE TABLE IF NOT EXISTS atlas_foncier.imports (
 source text NOT NULL, commune text NOT NULL CHECK (commune ~ '^(44|85)[0-9]{3}$'),
 millesime text NOT NULL, imported_at timestamptz NOT NULL DEFAULT now(),
 rows_count bigint NOT NULL CHECK (rows_count >= 0),
 complete boolean NOT NULL DEFAULT false,
 PRIMARY KEY (source, commune)
);
CREATE TABLE IF NOT EXISTS atlas_foncier.parcelle (
 id text PRIMARY KEY, commune text NOT NULL CHECK (commune ~ '^(44|85)[0-9]{3}$'),
 contenance_m2 numeric CHECK (contenance_m2 > 0),
 geom geometry(MultiPolygon,2154) NOT NULL,
 millesime text NOT NULL,
 CHECK (ST_IsValid(geom) AND NOT ST_IsEmpty(geom))
);
CREATE INDEX IF NOT EXISTS af_parcelle_geom ON atlas_foncier.parcelle USING gist(geom);
CREATE INDEX IF NOT EXISTS af_parcelle_surface ON atlas_foncier.parcelle(commune,contenance_m2);
CREATE TABLE IF NOT EXISTS atlas_foncier.voisine (
 a text REFERENCES atlas_foncier.parcelle(id) ON DELETE CASCADE,
 b text REFERENCES atlas_foncier.parcelle(id) ON DELETE CASCADE,
 limite_m double precision NOT NULL CHECK (limite_m > 0),
 PRIMARY KEY (a,b), CHECK (a<b)
);
CREATE INDEX IF NOT EXISTS af_voisine_b ON atlas_foncier.voisine(b);
CREATE TABLE IF NOT EXISTS atlas_foncier.batiment (
 id text PRIMARY KEY, commune text NOT NULL CHECK (commune ~ '^(44|85)[0-9]{3}$'),
 emprise_m2 numeric, annee integer, niveaux integer, hauteur_m numeric,
 logements integer, type_bien text, source text NOT NULL, millesime text NOT NULL,
 geom geometry(MultiPolygon,2154)
);
CREATE INDEX IF NOT EXISTS af_batiment_commune ON atlas_foncier.batiment(commune);
CREATE INDEX IF NOT EXISTS af_batiment_geom ON atlas_foncier.batiment USING gist(geom);
CREATE TABLE IF NOT EXISTS atlas_foncier.batiment_parcelle (
 batiment_id text REFERENCES atlas_foncier.batiment(id) ON DELETE CASCADE,
 parcelle_id text REFERENCES atlas_foncier.parcelle(id) ON DELETE CASCADE,
 methode text NOT NULL, PRIMARY KEY (batiment_id,parcelle_id)
);
CREATE INDEX IF NOT EXISTS af_bp_parcelle ON atlas_foncier.batiment_parcelle(parcelle_id);
-- Les diagnostics sont des observations datées, pas des attributs permanents.
-- Le rattachement doit être fourni par un identifiant officiel ou validé
-- pour un bien identifié ; aucune association déduite par simple proximité.
CREATE TABLE IF NOT EXISTS atlas_foncier.diagnostic (
 id text PRIMARY KEY, batiment_id text REFERENCES atlas_foncier.batiment(id) ON DELETE CASCADE,
 date_dpe date, surface_m2 numeric, energie numeric, ges numeric,
 classe_dpe text CHECK (classe_dpe ~ '^[A-G]$'),
 classe_ges text CHECK (classe_ges ~ '^[A-G]$'),
 cout_min numeric, cout_max numeric, source text NOT NULL,
 methode_lien text NOT NULL, millesime text NOT NULL
);
CREATE INDEX IF NOT EXISTS af_diag_batiment ON atlas_foncier.diagnostic(batiment_id);
-- L'adjacence exige une longueur commune, excluant un simple contact en angle.
CREATE OR REPLACE FUNCTION atlas_foncier.recalcul_voisines(c text)
RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE n bigint;
BEGIN
 IF c !~ '^(44|85)[0-9]{3}$' THEN RAISE EXCEPTION 'Commune non prise en charge'; END IF;
 DELETE FROM atlas_foncier.voisine v USING atlas_foncier.parcelle p
 WHERE (v.a=p.id OR v.b=p.id) AND p.commune=c;
 INSERT INTO atlas_foncier.voisine(a,b,limite_m)
 SELECT LEAST(p.id,q.id),GREATEST(p.id,q.id),s.longueur
 FROM atlas_foncier.parcelle p
 JOIN atlas_foncier.parcelle q ON p.id<>q.id AND p.geom && q.geom
 CROSS JOIN LATERAL (SELECT ST_Length(ST_Intersection(ST_Boundary(p.geom),ST_Boundary(q.geom))) AS longueur) s
 WHERE p.commune=c AND (q.commune<>c OR p.id<q.id) AND ST_Touches(p.geom,q.geom)
 AND s.longueur>0.05
 ON CONFLICT(a,b) DO UPDATE SET limite_m=EXCLUDED.limite_m;
 GET DIAGNOSTICS n=ROW_COUNT;
 RETURN n;
END $$;
COMMIT;
