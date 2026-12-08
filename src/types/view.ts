// Map and 3D layers the user can show or hide; hiding a layer never switches a rule off.
export type LayerId =
  'envelope' | 'design' | 'heightPlane' | 'roads' | 'setbacks' | 'labels' | 'context' | 'zone'

export type LayerVisibility = Readonly<Record<LayerId, boolean>>
