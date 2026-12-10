const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const ts = require("typescript")

function load(name) {
  const filename = path.resolve(__dirname, "../src/lib", `${name}.ts`)
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText
  const module = { exports: {} }
  new Function("module", "exports", code)(module, module.exports)
  return module.exports
}

const { mapMedusaProduct, finderVariantId } = load("map-product")
const { normalizeCatalog } = load("normalize-catalog")
const { buildFinderGroups, filterFinderProducts, EMPTY_FINDER_ANSWERS } = load("finder")
function product(id, group = "accessory", price = 100, stock = 1) {
  return mapMedusaProduct({
    id, title: "Same name", metadata: {
      catalog_id: "shared", gear_group: group, has_spec_filters: true,
      spec_filters: { group },
    },
    variants: [{ id: `variant_${id}`, inventory_quantity: stock,
      calculated_price: { calculated_amount: price } }],
  })
}

const a = product("a")
const b = product("b", "accessory", 200)
assert.notEqual(a.id, b.id, "Metadata collisions must not merge server products")
const catalog = normalizeCatalog([a, a, b, product("c", "tent"), product("d", "pole")])
assert.equal(catalog.length, 4)
assert.deepEqual(normalizeCatalog(catalog), catalog)
const legacy = [a, a, b].map(({ medusaId, catalogId, ...item }) => ({ ...item, id: "shared" }))
assert.equal(normalizeCatalog(legacy).length, 2, "Old offline snapshots must preserve distinct variants")
const matched = filterFinderProducts(catalog, EMPTY_FINDER_ANSWERS)
const groups = buildFinderGroups(matched)
assert.equal(groups.length, 3)
const accessory = groups.find((group) => group.group === "accessory")
assert.equal(accessory.defaultProductId, b.id)
assert.equal(accessory.options.filter((item) => item.id === b.id).length, 1)
assert.equal(finderVariantId(accessory.options.find((item) => item.id === a.id)), "variant_a")
assert.equal(buildFinderGroups(catalog.filter((item) => item.gearGroup !== "pole")).length, 0)
const ranked = buildFinderGroups([...catalog, product("e", "accessory", 999, 0)])
assert.equal(ranked.find((group) => group.group === "accessory").defaultProductId, b.id)
console.log("Finder identity regression checks passed")
