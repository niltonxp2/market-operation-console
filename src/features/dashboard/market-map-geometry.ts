import { geoEqualEarth, geoPath } from "d3-geo"
import { feature } from "topojson-client"
import countriesTopology from "world-atlas/countries-110m.json"
import type { GeometryCollection, Topology } from "topojson-specification"
import type { Dataset } from "@/market-data/dataset"

type Market = Dataset["markets"][number]

/**
 * Natural Earth 1:110m admin-0 countries, bundled through the world-atlas
 * package. Features are keyed by ISO 3166-1 numeric code.
 */
type CountriesTopology = Topology<{
  countries: GeometryCollection<{ name: string }>
}>

// A pinned, bundled asset rather than runtime input; the join test checks it.
const topology = countriesTopology as unknown as CountriesTopology

const ANTARCTICA = "010"

/** ISO 3166-1 alpha-3 → numeric, for the dataset's markets. */
const isoNumericByAlpha3: ReadonlyMap<string, string> = new Map([
  ["AUS", "036"],
  ["BRA", "076"],
  ["CAN", "124"],
  ["CHN", "156"],
  ["DEU", "276"],
  ["ESP", "724"],
  ["FRA", "250"],
  ["GBR", "826"],
  ["IND", "356"],
  ["ITA", "380"],
  ["JPN", "392"],
  ["MEX", "484"],
  ["USA", "840"],
])

export const MAP_WIDTH = 960
export const MAP_HEIGHT = 470

export interface CountryShape {
  /** ISO 3166-1 numeric code; a few disputed territories have none. */
  id: string | undefined
  name: string
  /** SVG path data in the map's viewBox. */
  path: string
}

function projectCountries(): Array<CountryShape> {
  const countries = feature(topology, topology.objects.countries)
  countries.features = countries.features.filter(
    (country) => country.id !== ANTARCTICA
  )
  const projection = geoEqualEarth().fitSize([MAP_WIDTH, MAP_HEIGHT], countries)
  const toPath = geoPath(projection)
  return countries.features.map((country) => ({
    id: country.id === undefined ? undefined : String(country.id),
    name: country.properties.name,
    path: toPath(country) ?? "",
  }))
}

/** Every country outline, projected once because the geometry never changes. */
export const countryShapes: ReadonlyArray<CountryShape> = projectCountries()

/** The map country that represents a market, joined on its ISO code. */
export function countryForMarket(market: Market): CountryShape | undefined {
  const id = isoNumericByAlpha3.get(market.iso3)
  if (id === undefined) return undefined
  return countryShapes.find((country) => country.id === id)
}
