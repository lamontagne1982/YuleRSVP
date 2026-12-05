import { feature, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import type { Feature, FeatureCollection, MultiLineString } from "geojson";
import countries110m from "world-atlas/countries-110m.json";

/**
 * Natural Earth 1:110m countries (public domain, via the world-atlas package).
 * Imported only by the tracker's lazy chunks, so it never ships on other pages.
 */
type WorldTopology = Topology<{
  countries: GeometryCollection;
  land: GeometryCollection;
}>;

const topo = countries110m as unknown as WorldTopology;

export const land = feature(topo, topo.objects.land) as unknown as FeatureCollection;
export const countries = feature(topo, topo.objects.countries) as unknown as FeatureCollection;
export const borders = mesh(topo, topo.objects.countries, (a, b) => a !== b) as unknown as MultiLineString;

export type CountryFeature = Feature;
