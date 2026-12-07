const explanations: Readonly<Record<string, string>> = {
  zone: 'This plot is assessed as residential zone ย.10. Confirm its actual zone before relying on these results.',
  'large-building':
    'The design’s height and total floor area decide whether large-building rules apply.',
  'extra-large': 'The design’s total floor area decides whether extra-large-building rules apply.',
  'high-rise':
    'The design’s height decides whether high-rise rules apply. Those rules also affect setbacks and road access.',
  'open-space-floor':
    'Leave open land beside the building, measured against its largest floor. Other open-space rules may require more.',
  'road-narrow':
    'Keep the building back from the road centreline. Part of the required distance is already within the road.',
  'road-under-10':
    'Keep the building back from the road centreline. The setback inside your plot depends on the road width.',
  'road-10-20':
    'The road side of the building must sit back in proportion to the road width. Wider roads need more space.',
  'road-over-20': 'Keep a clear setback between the building and the road boundary.',
  'bangkok-road':
    'The road width and building size decide the road setback. Narrow roads are measured from the centreline; wider roads from the road boundary.',
  'height-road':
    'The building can rise higher farther from the nearest road. Each part is checked against the far side of that road.',
  'bangkok-height':
    'Each part of the building must stay below the height allowed by its distance from the far side of the nearest road.',
  'side-openings':
    'Walls with windows, doors, vents or balconies need space from neighbouring land. Taller walls need a larger gap.',
  'side-solid':
    'A solid wall may sit closer to neighbouring land, subject to the boundary and height conditions below.',
  'bangkok-side':
    'Leave space between the building and neighbouring land. Higher floors or taller walls need a larger gap.',
  'clear-space': 'Leave clear space all around the building. Taller buildings need more room.',
  'far-definition':
    'FAR compares all building floor area with the plot area. It is a floor-area budget, even when more space fits inside the envelope.',
  'osr-definition':
    'OSR compares uncovered open land with all building floor area. Its base is floor area, rather than plot area.',
  far: 'FAR is all building floor area divided by plot area. The plot has a total floor-area budget. Adding floors or widening them uses more of that budget.',
  'national-far':
    'The national floor-area cap also applies. The stricter applicable floor-area limit governs this design.',
  osr: 'OSR is uncovered open land divided by all building floor area, not plot area. Keep enough uncovered land for the total floor area. More floor area needs more open land, and building-control minimums still apply.',
  permeable:
    'Part of the open land must let water soak into the ground for planting. The plot drawing cannot confirm the proposed surface.',
  'road-access':
    'The building needs enough continuous frontage on a public road of the required width. Larger floor areas can require a wider road.',
  'road-continuation':
    'The access road must continue to another qualifying public road. Confirm this beyond the drawn plot.',
  'fire-road':
    'Keep an uncovered route around the building for fire engines. The plot drawing does not confirm a usable access route.',
  'high-rise-setback':
    'Keep the outer building line away from roads and neighbouring land, above and below ground. Foundations have an exception.',
  'high-rise-open-space':
    'Keep the required share of the plot open around this residential building.',
  'bangkok-open-space':
    'Keep the required share of the plot open. Another open-space rule may require a larger area.',
  'design-fit':
    'The requested design must have room for its floors within the applicable setbacks. If floors cannot fit, the design stays flagged for correction.',
  'corner-height':
    'More than one road fronts this plot. Review the corner-road height conditions with the cited source.',
}

export function ruleExplanation(id: string): string {
  return (
    explanations[id] ??
    'Compare this design’s measured result with the requirement below. Confirm the cited conditions before proceeding.'
  )
}
