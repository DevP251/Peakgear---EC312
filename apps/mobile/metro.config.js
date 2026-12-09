const { getDefaultConfig } = require("expo/metro-config")
const path = require("path")

const projectRoot = __dirname
const config = getDefaultConfig(projectRoot)

config.resolver.disableHierarchicalLookup = true
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(projectRoot, "../../node_modules"),
]
config.resolver.extraNodeModules = {
  react: path.resolve(projectRoot, "node_modules/react"),
}

module.exports = config
