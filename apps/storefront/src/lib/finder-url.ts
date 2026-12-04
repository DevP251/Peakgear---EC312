// ─────────────────────────────────────────────────────────────────────────────
// Pure URL Query Serializer / Deserializer for Smart Gear-Finder Results
// Allows safe F5 reloads and shareable URLs without storing business logic in UI.
// ─────────────────────────────────────────────────────────────────────────────

export const DEFAULT_FINDER_ANSWERS: Record<string, string | string[]> = {
  gear_groups: [],
  activity: 'any',
  weather: 'any',
  water_need: 'any',
  max_item_weight: 'any',
  capacity_backpack: 'b_any',
  capacity_hydration: 'h_any',
  tent_occupancy: 'any',
  night_temperature: 'any',
  audience: 'any',
  max_item_price: 'any',
}

export function cleanHiddenFinderBranchAnswers(
  raw: Record<string, unknown>
): Record<string, string | string[]> {
  const groups = Array.isArray(raw.gear_groups)
    ? raw.gear_groups.map(String).filter(Boolean)
    : typeof raw.gear_groups === 'string' && raw.gear_groups
    ? [raw.gear_groups]
    : []

  const hasAny = groups.includes('any')
  const next: Record<string, string | string[]> = {
    gear_groups: groups,
    activity: typeof raw.activity === 'string' && raw.activity ? raw.activity : 'any',
    weather: typeof raw.weather === 'string' && raw.weather ? raw.weather : 'any',
    water_need: typeof raw.water_need === 'string' && raw.water_need ? raw.water_need : 'any',
    max_item_weight: typeof raw.max_item_weight === 'string' && raw.max_item_weight ? raw.max_item_weight : 'any',
    max_item_price: typeof raw.max_item_price === 'string' && raw.max_item_price ? raw.max_item_price : 'any',
  }

  if (hasAny || groups.includes('backpack')) {
    next.capacity_backpack =
      typeof raw.capacity_backpack === 'string' && raw.capacity_backpack ? raw.capacity_backpack : 'b_any'
  }
  if (hasAny || groups.includes('hydration')) {
    next.capacity_hydration =
      typeof raw.capacity_hydration === 'string' && raw.capacity_hydration ? raw.capacity_hydration : 'h_any'
  }
  if (hasAny || groups.includes('tent')) {
    next.tent_occupancy =
      typeof raw.tent_occupancy === 'string' && raw.tent_occupancy ? raw.tent_occupancy : 'any'
  }
  if (hasAny || groups.includes('sleeping_bag')) {
    next.night_temperature =
      typeof raw.night_temperature === 'string' && raw.night_temperature ? raw.night_temperature : 'any'
  }
  const audienceGroups = ['backpack', 'footwear', 'clothing', 'wearable_accessory']
  if (hasAny || groups.some((g) => audienceGroups.includes(g))) {
    next.audience = typeof raw.audience === 'string' && raw.audience ? raw.audience : 'any'
  }

  return next
}

export function serializeFinderAnswersToQuery(answers: Record<string, unknown>): string {
  const clean = cleanHiddenFinderBranchAnswers(answers)
  const params = new URLSearchParams()

  const groups = Array.isArray(clean.gear_groups) ? clean.gear_groups : []
  if (groups.length > 0) params.set('groups', groups.join(','))
  if (clean.activity && clean.activity !== 'any') params.set('activity', String(clean.activity))
  if (clean.weather && clean.weather !== 'any') params.set('weather', String(clean.weather))
  if (clean.water_need && clean.water_need !== 'any') params.set('water', String(clean.water_need))
  if (clean.max_item_weight && clean.max_item_weight !== 'any') params.set('weight', String(clean.max_item_weight))
  if (clean.capacity_backpack && clean.capacity_backpack !== 'b_any') params.set('cap_b', String(clean.capacity_backpack))
  if (clean.capacity_hydration && clean.capacity_hydration !== 'h_any') params.set('cap_h', String(clean.capacity_hydration))
  if (clean.tent_occupancy && clean.tent_occupancy !== 'any') params.set('tent', String(clean.tent_occupancy))
  if (clean.night_temperature && clean.night_temperature !== 'any') params.set('temp', String(clean.night_temperature))
  if (clean.audience && clean.audience !== 'any') params.set('audience', String(clean.audience))
  if (clean.max_item_price && clean.max_item_price !== 'any') params.set('price', String(clean.max_item_price))

  return params.toString()
}

export function parseFinderQueryToAnswers(
  searchParams: Record<string, string | string[] | undefined>
): { hasQuery: boolean; answers: Record<string, string | string[]> } {
  const getOne = (key: string): string | undefined => {
    const val = searchParams[key]
    return Array.isArray(val) ? val[0] : val
  }

  const keys = ['groups', 'activity', 'weather', 'water', 'weight', 'cap_b', 'cap_h', 'tent', 'temp', 'audience', 'price']
  const hasQuery = keys.some((k) => {
    const v = getOne(k)
    return typeof v === 'string' && v.trim().length > 0
  })

  if (!hasQuery) {
    return { hasQuery: false, answers: { ...DEFAULT_FINDER_ANSWERS } }
  }

  const groupsStr = getOne('groups')
  const gear_groups = groupsStr
    ? groupsStr.split(',').map((s) => s.trim()).filter(Boolean)
    : ['any']

  const answers = cleanHiddenFinderBranchAnswers({
    gear_groups,
    activity: getOne('activity') || 'any',
    weather: getOne('weather') || 'any',
    water_need: getOne('water') || 'any',
    max_item_weight: getOne('weight') || 'any',
    capacity_backpack: getOne('cap_b') || 'b_any',
    capacity_hydration: getOne('cap_h') || 'h_any',
    tent_occupancy: getOne('tent') || 'any',
    night_temperature: getOne('temp') || 'any',
    audience: getOne('audience') || 'any',
    max_item_price: getOne('price') || 'any',
  })

  return { hasQuery: true, answers }
}
