(function (W) {
  'use strict';
  // v1.2.416 reconciled interior: east-west upper Kilbowie walkway, Carinthia Square escalators.
  // v1.2.405 real Clyde Shopping Centre interior (plan metres, 1 unit = 1 m).
  // Game frame: +X = east, +Z = south, +Y = up. Upper entrance level y = 5, lower concourse y = 0.
  // Northern east-west entrance walkway runs along X at z -5.5..5.5 (upper level), west arch at x = -52.
  // Escalators descend eastward x -29.5..-8 beside Subway (south side). Main north-south concourse runs
  // along +Z at x 0.4..11.6 under the glazed barrel vault. East arm continues to PureGym.
  var wins = [
    {id:'hole_arch_north', zone:'start', x:-45.5, y:5, z:-5.5, nx:0, nz:-1, width:2.4, exterior:true, outside:[-45.5,5,-7.2], inside:[-45.5,5,-4.2]},
    {id:'hole_walkway_north', zone:'start', x:-35.0, y:5, z:-5.5, nx:0, nz:-1, width:2.4, exterior:true, outside:[-35.0,5,-7.2], inside:[-35.0,5,-4.2]},
    {id:'hole_east_arm_north', zone:'start', x:24.0, y:0, z:-5.5, nx:0, nz:-1, width:2.4, exterior:true, outside:[24.0,0,-7.2], inside:[24.0,0,-4.2]},
    {id:'hole_concourse_south', zone:'start', x:8.6, y:0, z:104.0, nx:0, nz:1, width:2.4, exterior:true, outside:[8.6,0,105.7], inside:[8.6,0,102.7]}
  ];
  var G = {};
  function a(name, x, y, z, ry, label) { G[name] = {label:label || name, x:x, y:y, z:z, ry:ry, zone:'start'}; }
  var E = Math.PI / 2, Wp = -Math.PI / 2, Nn = Math.PI, Ss = 0;
  // Upper entrance walkway walls (south wall faces north: ry PI; north wall faces south: ry 0)
  a('arch', -48.5, 5, 5.3, Nn, 'Entrance Walkway');
  a('arch_east', -48.5, 5, -5.3, Ss, 'Entrance Walkway');
  a('hallway_west', -42.0, 5, 5.3, Nn, 'Entrance Walkway');
  a('hallway_east', -40.5, 5, -5.3, Ss, 'Superdrug');
  a('hallway_north', -33.0, 5, -5.3, Ss, 'Superdrug');
  a('escalator_foot', -31.0, 5, 5.3, Nn, 'Alan Barber Shop');
  a('perk_slickhands', -37.5, 5, 5.3, Nn, 'Alan Barber Shop');
  // Lower level by the escalator foot and Subway
  a('escalator_head', -3.0, 0, -5.3, Ss, 'Escalator Foot');
  a('perk_ironbark', -5.5, 0, 5.3, Nn, 'Subway');
  a('perk_secondwind', 15.5, 0, -5.3, Ss, 'Primark');
  a('subway', -1.5, 0, 5.3, Nn, 'Subway');
  a('breaker_a', -4.5, 0, 5.3, Nn, 'Subway');
  a('atrium_east', 20.0, 0, -5.3, Ss, 'Primark');
  // Main concourse west side (wall x = 0.4, faces east) and east side (wall x = 11.6, faces west)
  a('atrium_west', 0.6, 0, 15.0, E, 'Jupiter Beds');
  a('farmfoods', 0.6, 0, 19.5, E, 'Jupiter Beds');
  a('breaker_b', 0.6, 0, 23.0, E, 'Jupiter Beds');
  a('west_lane', 0.6, 0, 30.0, E, 'Celtic');
  a('wilko', 0.6, 0, 36.0, E, 'Warren James');
  a('breaker_c', 0.6, 0, 40.0, E, 'Warren James');
  a('west_wing', 0.6, 0, 52.0, E, 'Trespass');
  a('upper_west', 0.6, 0, 84.0, E, 'JD Sports');
  a('east_lane', 11.4, 0, 14.0, Wp, 'B&M');
  a('atrium_north', 11.4, 0, 20.0, Wp, 'New Look');
  a('east_wing', 11.4, 0, 33.0, Wp, 'Boots');
  a('perk_hairtrigger', 11.4, 0, 27.0, Wp, 'Boots');
  a('perk_highlandstride', 11.4, 0, 45.0, Wp, 'Card Factory');
  a('perk_packhorse', 11.4, 0, 70.0, Wp, 'Officers Club');
  a('box_east', 11.4, 0, 52.0, Wp, 'Deichmann');
  a('box_west', 0.6, 0, 66.0, E, 'Barrhead Travel');
  a('perk_shockproof', 0.6, 0, 72.0, E, 'Closed Unit');
  a('perk_quickdraw', 0.6, 0, 76.0, E, 'Closed Unit');
  // South end wall of the concourse (z = 104, faces north)
  a('lower_mall', 6.0, 0, 60.0, Nn, 'Main Concourse');
  a('trap_hall', 6.0, 0, 56.0, Ss, 'Main Concourse');
  a('trap_switch', 9.8, 0, 58.5, Wp, 'Main Concourse');
  a('box_north', 0.6, 0, 90.0, Math.PI/2, 'Main Concourse');
  a('pap_route', 11.3, 0, 90.0, -Math.PI/2, 'Main Concourse');
  a('perk_hawkeye', 0.6, 0, 95.0, Math.PI/2, 'Main Concourse');
  a('perk_staticflux', 11.4, 0, 95.0, -Math.PI/2, 'Main Concourse');
  a('perk_frostweb', 0.6, 0, 100.0, Math.PI/2, 'Main Concourse');
  a('perk_everafter', 11.4, 0, 100.0, -Math.PI/2, 'Main Concourse');
  a('perk_bareknuckle', 11.4, 0, 96.0, Wp, 'SemiChem');
  a('upper_east', 11.4, 0, 80.0, Wp, 'Costa');

  W.__glxZombiesTownAnchors = {
    name: 'Clyde Shopping Centre',
    origin: {x:0, y:0, z:0},
    bounds: {minX:-70, maxX:70, minZ:-30, maxZ:130, minY:-9, maxY:30},
    spawn: [-48.5, 5, 0],
    spawnYaw: -Math.PI / 2,
    mall: {minX:-52, maxX:36, minZ:-5.5, maxZ:104},
    zones: {start: {id:'start', name:'Clyde Shopping Centre'}},
    units: [],
    doors: [],
    windows: wins,
    escalators: [{id:'clyde', x:[-1.6, 1.6], z0:-29.5, z1:-8, y0:5, y1:0, axis:'x'}],
    ramps: [], stairs: [], perks: [],
    mysteryBoxes: [{id:'route_box_west', x:0.9, y:0, z:66, ry:Math.PI/2, zone:'start'}],
    packAPunch: {x:6.0, y:0, z:103.0, ry:Math.PI, zone:'start'},
    walls: [], powers: [],
    streetlamps: [],
    lavaBeds: [], drops: [], lootStashes: [], wallbuys: [], wings: [],
    shops: [],
    v2Route: true,
    gameplayAnchors: G,
    v2Trap: {id:'trap_mall', name:'Electric Trap', anchor:'trap_hall', switchAnchor:'trap_switch', width:8, depth:3, cost:1000, active:25, cooldown:35, playerDamage:30, tick:.25},
    route: {hall: {x:5.5, z0:-52, z1:-29.5, y:5, h:4.6}, mall: {x:5.6, z0:5.5, z1:104, y:0, h:4.6}}
  };
  var query=(W.location&&W.location.search)||'';
  if(!W.__noClydebankDoorUfo&&!/[?&]noClydebankDoorUfo=1(?:&|$)/.test(query)){
    var L=W.__glxZombiesTownAnchors;
    L.zones.westforecourt={id:'westforecourt',name:'Clydebank West Forecourt'};
    L.doors.push({id:'clydebank_west_entrance',name:'Clydebank Entrance',x:-51.9,y:5,z:0,
      along:'z',width:4.2,cost:750,zone:'westforecourt'});
    L.v2Doors=(L.v2Doors||[]).concat(['clydebank_west_entrance']);
    L.bounds.minX=-78;
  }
})(window);
