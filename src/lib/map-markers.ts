import type { Unit } from './types';
export function groupMapMarkers(units:Unit[],zoom=1){const groups:{x:number;y:number;units:Unit[]}[]=[];for(const u of units){const group=groups.find(g=>Math.abs(g.x-u.mapX)<20/zoom&&Math.abs(g.y-u.mapY)<11/zoom);if(group)group.units.push(u);else groups.push({x:u.mapX,y:u.mapY,units:[u]});}return groups;}
