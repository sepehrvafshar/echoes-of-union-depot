// Game content for Echoes of Union Depot.
// Positions are image coordinates: u = 0..1 across the panorama, v = 0..1 top to bottom.
// Historical facts are drawn from the El Paso Union Passenger Station brochure
// (El Paso Community Foundation, Harvey Girls of El Paso, TTU College of Architecture – El Paso, 2021)
// and the 1975 National Register nomination. Spirits are fictional composite characters.

export const SCENES = {
  plaza: {
    title: 'Coldwell Street Corner',
    caption: 'Outside the depot, under the bell tower',
    yaw: -1.76,
    links: [
      { to: 'portico', u: 0.085, v: 0.80, label: 'Walk to the arcaded porch' },
      { to: 'west-lot', u: 0.80, v: 0.80, label: 'Cross to the station lot' },
    ],
    info: [
      { id: 'burnham', u: 0.086, v: 0.33, title: 'A Burnham landmark',
        text: 'Union Depot was designed by the Chicago firm of Daniel H. Burnham & Company and opened on March 1, 1906. Its Neoclassical Revival design is crowned by a six-story bell tower at the northeast corner.' },
      { id: 'pass', u: 0.36, v: 0.52, title: 'The Pass of the North',
        text: 'El Paso–Ciudad Juárez grew where ancient trade routes met. El Camino Real de Tierra Adentro (1598) and the Butterfield Overland Trail (1858) both crossed this pass long before the railroads came.' },
      { id: 'sanfrancisco', u: 0.555, v: 0.37, title: 'A street to the station',
        text: 'Until the early 1970s, San Francisco Avenue ran straight from the station to Pioneer Plaza downtown. Later construction broke that view; today a pedestrian corridor reconnects them.' },
    ],
    spirit: 'bricklayer',
    stationmaster: { u: 0.30, v: 0.56 },
  },
  'west-lot': {
    title: 'The Station Lot',
    caption: 'Where the west wing once stood',
    yaw: 0,
    links: [
      { to: 'plaza', u: 0.47, v: 0.80, label: 'Back to Coldwell Street' },
      { to: 'tracks', u: 0.22, v: 0.80, label: 'Head to the overlook above the tracks' },
    ],
    info: [
      { id: 'westwing', u: 0.05, v: 0.50, title: 'The vanished west wing',
        text: 'A one-story wing once stretched west from the depot, holding the Harvey House, mail and freight services. Several of these utilitarian buildings were demolished in the late 1970s when the station became a public transit center.' },
      { id: 'rea', u: 0.95, v: 0.52, title: 'Before FedEx and UPS',
        text: 'The Railway Express Agency, the largest package express service in the U.S. from 1918 to 1975, operated at the west end of Union Station.' },
    ],
    artifact: { id: 'spike', u: 0.62, v: 0.86 },
  },
  tracks: {
    title: 'Overlook Above the Tracks',
    caption: 'The rail yard Burnham laid out',
    yaw: 0.35,
    links: [
      { to: 'west-lot', u: 0.16, v: 0.80, label: 'Back to the station lot' },
      { to: 'north-door', u: 0.95, v: 0.78, label: 'Follow the building to the trackside doors' },
    ],
    info: [
      { id: 'tentrains', u: 0.665, v: 0.46, title: 'Ten trains at once',
        text: 'Burnham’s firm also designed the train yard beside the station, arranged so that as many as ten trains could load or unload at the same time.' },
      { id: 'eightlines', u: 0.78, v: 0.45, title: 'Where the lines met',
        text: 'In 1881 the Southern Pacific arrived from the west, the Santa Fe weeks later from the north, and the Texas & Pacific linked up that December, making the nation’s second transcontinental route. The Mexican Central reached Mexico City in 1884. Eventually eight rail lines met at El Paso.' },
      { id: 'hands', u: 0.42, v: 0.55, title: 'Built by many hands',
        text: 'Chinese, Irish, German and Scandinavian immigrants, newly freed African Americans, and Mexican workers known as “traqueros” laid these lines, doing hard and often dangerous work for low wages.' },
    ],
    spirit: 'foreman',
    artifact: { id: 'brick', u: 0.885, v: 0.88 },
  },
  'north-door': {
    title: 'Trackside Doors',
    caption: 'The passenger side of the depot',
    yaw: -0.5,
    links: [
      { to: 'tracks', u: 0.66, v: 0.76, label: 'Back to the overlook' },
      { to: 'hall-north', u: 0.075, v: 0.70, label: 'Go inside' },
      { to: 'baggage', u: 0.93, v: 0.80, label: 'Walk under the canopy to Baggage Claim' },
    ],
    info: [
      { id: 'international', u: 0.21, v: 0.42, title: 'The first international station',
        text: 'Union Depot served twenty-two daily trains when it opened, including trains to and from Mexico. That made it the first union station in the U.S. built expressly for international traffic.' },
      { id: 'troops', u: 0.52, v: 0.45, title: 'Troop trains',
        text: 'During the Mexican Revolution and both World Wars, troop trains rolled past the station — as many as thirty a day — and soldiers were fed in the station or handed box lunches in the cars.' },
    ],
    spirit: 'telegrapher',
  },
  baggage: {
    title: 'Baggage Claim Entrance',
    caption: 'Under the green iron canopy',
    yaw: 0,
    links: [
      { to: 'hall-south', u: 0.50, v: 0.68, label: 'Go inside' },
      { to: 'north-door', u: 0.17, v: 0.82, label: 'Walk to the trackside doors' },
      { to: 'portico', u: 0.94, v: 0.82, label: 'Walk to the arcaded porch' },
    ],
    info: [
      { id: 'amtrak', u: 0.715, v: 0.42, title: 'Still a working station',
        text: 'Since 1971 Amtrak has run the only passenger trains here, including the Sunset Limited between Los Angeles and New Orleans. Amtrak lists Union Depot as one of its Great American Stations.' },
      { id: 'canopy', u: 0.37, v: 0.14, title: 'The canopy',
        text: 'Arriving passengers entered on the north side, where a canopy framed the entrance and continued around to the west side of the building.' },
    ],
    artifact: { id: 'telegram', u: 0.79, v: 0.74 },
  },
  portico: {
    title: 'The Arcaded Porch',
    caption: 'Red brick, scored and smooth',
    yaw: 0,
    links: [
      { to: 'vestibule', u: 0.035, v: 0.64, label: 'Go inside' },
      { to: 'plaza', u: 0.52, v: 0.86, label: 'Walk out to Coldwell Street' },
      { to: 'baggage', u: 0.80, v: 0.82, label: 'Walk to Baggage Claim' },
    ],
    info: [
      { id: 'bays', u: 0.25, v: 0.40, title: 'Seven bays of brick',
        text: 'The red brick façade is divided into bays, each defined by a pair of windows on each floor. The center bays are smooth while the end bays are scored, a deliberate contrast.' },
      { id: 'union', u: 0.92, v: 0.30, title: 'Why “Union”?',
        text: 'In 1903 El Paso’s railroads formed the Union Passenger Depot Company to replace scattered stations with one. “Union” meant several rail companies shared it. “Union Passenger Station” is carved over the east entrance.' },
    ],
    spirit: 'draftsman',
  },
  vestibule: {
    title: 'Entrance Vestibule',
    caption: 'Between the street and the waiting room',
    yaw: 0.2,
    links: [
      { to: 'portico', u: 0.565, v: 0.66, label: 'Step out to the porch' },
      { to: 'hall', u: 0.13, v: 0.70, label: 'Enter the waiting room' },
    ],
    info: [
      { id: 'littleplans', u: 0.72, v: 0.45, title: '“Make no little plans”',
        text: 'Burnham is remembered for his advice: “Make no little plans; they have no magic to stir men’s blood.” He also designed Washington, D.C.’s Union Station and the 1909 Plan of Chicago.' },
      { id: 'builders', u: 0.40, v: 0.40, title: 'Who built it',
        text: 'The El Paso construction firm Buchanan and Powers built the station. The Union Passenger Depot Company had quickly engaged Burnham, one of the best-known architects of the day.' },
    ],
    artifact: { id: 'blueprint', u: 0.905, v: 0.84 },
  },
  'hall-south': {
    title: 'Waiting Room – End Bay',
    caption: 'Looking into the great hall',
    yaw: 0,
    links: [
      { to: 'hall', u: 0.52, v: 0.70, label: 'Walk to the benches' },
      { to: 'baggage', u: 0.04, v: 0.62, label: 'Step out to Baggage Claim' },
    ],
    info: [
      { id: 'jimcrow', u: 0.135, v: 0.45, title: 'Separate waiting rooms',
        text: 'Under Texas Jim Crow laws the station had segregated waiting rooms, restrooms and eating areas. White passengers used the east side; Black passengers were assigned rooms on the south. El Paso ended the policy by city ordinance in 1962.' },
      { id: 'ttu', u: 0.52, v: 0.36, title: 'A school upstairs',
        text: 'Since 2010 Texas Tech University has leased the second floor and west wing for its El Paso College of Architecture, so students now study above the waiting room.' },
    ],
  },
  hall: {
    title: 'The Grand Waiting Room',
    caption: 'Benches, marble and Diocletian windows',
    yaw: 0,
    links: [
      { to: 'hall-south', u: 0.53, v: 0.60, label: 'Walk to the end bay' },
      { to: 'mural', u: 0.79, v: 0.72, label: 'Walk toward the mural' },
      { to: 'vestibule', u: 0.035, v: 0.66, label: 'Go to the entrance vestibule' },
      { to: 'lunchroom', u: 0.30, v: 0.66, label: 'Go to the old lunchroom corner' },
    ],
    info: [
      { id: 'windows', u: 0.62, v: 0.08, title: 'Diocletian windows',
        text: 'The waiting room is ringed by high, semicircular Diocletian windows that admit the bright El Paso sun. The walls were plastered off-white, and the ceramic floor is white with red and green details.' },
      { id: 'celebs', u: 0.42, v: 0.52, title: 'A famous stopover',
        text: 'Travelers like John Barrymore and Sarah Bernhardt broke their journeys here. In 1948 President Harry S. Truman spoke at Union Station, and in 1960 Elvis Presley was mobbed by fans on his way to California.' },
    ],
    spirit: 'fan',
  },
  mural: {
    title: 'The Transportation Mural',
    caption: 'Past, present and future on the west wall',
    yaw: 1.1,
    links: [
      { to: 'hall', u: 0.20, v: 0.74, label: 'Back to the benches' },
      { to: 'hall-north', u: 0.82, v: 0.66, label: 'Walk to the north doors' },
    ],
    info: [
      { id: 'downey', u: 0.685, v: 0.42, title: 'John Downey’s mural',
        text: 'In 1983 graphic artist John Downey was commissioned to paint a mural of El Paso’s transportation legacy — past, present and future — on the west wall of the waiting room.' },
      { id: 'restored', u: 0.505, v: 0.42, title: 'The 1981 restoration',
        text: 'Architects Garland and Hilles returned the station to Burnham’s design: the stucco was stripped to expose the red brick, the tower spire was rebuilt, and the columns were finished in imported marble.' },
    ],
    artifact: { id: 'ticket', u: 0.17, v: 0.88 },
  },
  'hall-north': {
    title: 'North Doors',
    caption: 'A quiet corner off the waiting room',
    yaw: -2.0,
    links: [
      { to: 'north-door', u: 0.13, v: 0.66, label: 'Step out to the tracks side' },
      { to: 'mural', u: 0.62, v: 0.70, label: 'Walk into the waiting room' },
      { to: 'lunchroom', u: 0.35, v: 0.70, label: 'Go to the old lunchroom corner' },
    ],
    info: [
      { id: 'saved', u: 0.13, v: 0.36, title: 'Saved by the community',
        text: 'As passenger service declined, community groups fought to save the building. It was listed on the National Register of Historic Places in 1975, and the City of El Paso bought it for its transit system, now Sun Metro.' },
      { id: 'remodel', u: 0.885, v: 0.50, title: 'The 1941 makeover',
        text: 'In 1941, over many El Pasoans’ objections, architect Mabel Welch remodeled the depot in a Southwestern Mission style: the red brick was covered in cream stucco and the tower’s spire was replaced with a low roof.' },
    ],
    artifact: { id: 'fork', u: 0.24, v: 0.86 },
  },
  lunchroom: {
    title: 'The Old Lunchroom Corner',
    caption: 'Where the Harvey House once served',
    yaw: -1.2,
    links: [
      { to: 'hall', u: 0.90, v: 0.74, label: 'Back to the waiting room' },
      { to: 'hall-north', u: 0.10, v: 0.70, label: 'Go to the north doors' },
    ],
    info: [
      { id: 'harvey', u: 0.52, v: 0.36, title: 'The Harvey House',
        text: 'The Fred Harvey Company opened a restaurant here in April 1906. The El Paso Herald described fumed oak paneling, stained glass, Irish linen and Sheffield flatware engraved “Fred Harvey.” It was the place to celebrate.' },
      { id: 'harveygirls', u: 0.73, v: 0.44, title: 'The Harvey Girls',
        text: 'Harvey Girls signed one-year contracts and earned $17.50 a month plus room and board. In El Paso’s heat their uniform was white with a black bow tie. The restaurant closed in 1948 after 42 years.' },
    ],
    spirit: 'harveygirl',
  },
};

// Map layout (schematic, not to scale) for the fast-travel map.
export const MAP = {
  plaza: [80, 20], 'west-lot': [20, 22], portico: [68, 46], vestibule: [58, 47], hall: [47, 54],
  lunchroom: [38, 42], 'hall-north': [34, 58], mural: [44, 66], 'hall-south': [56, 66],
  'north-door': [20, 60], baggage: [48, 82], tracks: [14, 88],
};

export const ARTIFACTS = {
  spike:     { name: 'Railroad spike', note: 'Iron, worn smooth by a hammer. Still warm.' },
  blueprint: { name: 'Rolled blueprint', note: 'Stamped “D. H. Burnham & Co., Chicago — 1904.”' },
  telegram:  { name: 'Unsent telegram', note: '“PRESIDENTS MEET TOMORROW STOP CROWDS EXPECTED STOP”' },
  fork:      { name: 'Silver fork', note: 'Engraved on the handle: “Fred Harvey.”' },
  brick:     { name: 'Red brick', note: 'Flecked with cream-colored stucco.' },
  ticket:    { name: 'Torn ticket stub', note: 'Southern Pacific, 1960. One way to California.' },
};

export const SPIRITS = {
  foreman: {
    name: 'The Track Foreman', era: '1881', scene: 'tracks', u: 0.585, v: 0.63, artifact: 'spike',
    intro: 'My crew drove the last spikes on this line. One spike I kept for luck — and lost it somewhere back on the station lot. I can’t leave until I hold it again.',
    waiting: 'The station lot… it must be on the ground there.',
    question: 'In 1881, which railroad reached the Pass of the North first, coming from the west?',
    options: ['The Southern Pacific', 'The Texas & Pacific', 'The Mexican Central'], answer: 0,
    farewell: 'Southern Pacific, from the west — and the whole country followed. Thank you, detective.',
  },
  draftsman: {
    name: 'The Draftsman', era: '1905', scene: 'portico', u: 0.15, v: 0.58, artifact: 'blueprint',
    intro: 'I came from Chicago to see the drawings built. Then I misplaced the blueprint — somewhere inside, near the stairs. Without it, how will anyone remember what this was meant to be?',
    waiting: 'Inside the doors, by the stairs. Please hurry.',
    question: 'Which firm designed Union Depot?',
    options: ['Trost & Trost of El Paso', 'Daniel H. Burnham & Company of Chicago', 'Garland and Hilles'], answer: 1,
    farewell: 'Burnham’s office, yes. “Make no little plans.” I can rest now.',
  },
  telegrapher: {
    name: 'The Telegraph Operator', era: '1909', scene: 'north-door', u: 0.135, v: 0.55, artifact: 'telegram',
    intro: 'The biggest news of my life, and I never sent it! The telegram blew away toward Baggage Claim. Find it before the crowds arrive.',
    waiting: 'Baggage Claim, under the canopy. Hurry!',
    question: 'In October 1909, which two presidents first met in El Paso and Ciudad Juárez?',
    options: ['Woodrow Wilson and Venustiano Carranza', 'Harry S. Truman and Miguel Alemán', 'William H. Taft and Porfirio Díaz'], answer: 2,
    farewell: 'Taft and Díaz — the first meeting of a U.S. and a Mexican president. Message sent. Stop.',
  },
  harveygirl: {
    name: 'The Harvey Girl', era: '1926', scene: 'lunchroom', u: 0.30, v: 0.60, artifact: 'fork',
    intro: 'Every place was set perfectly — except one fork. Mr. Harvey’s rules! I think it slid under a radiator by the north doors.',
    waiting: 'By the north doors, near the radiator.',
    question: 'What did Harvey Girls wear in El Paso’s heat?',
    options: ['A white uniform with a black bow tie', 'A black dress with a white apron', 'A red-and-green striped dress'], answer: 0,
    farewell: 'White, with a black bow tie. The table is set. Thank you, dear.',
  },
  bricklayer: {
    name: 'The Bricklayer', era: '1941', scene: 'plaza', u: 0.13, v: 0.58, artifact: 'brick',
    intro: 'I laid this brick by hand back in 1905. Now they’re covering it all in stucco. I hid one brick to remember it by… down by the tracks.',
    waiting: 'Near the tracks, at the edge of the walk.',
    question: 'What did the 1941 remodel do to the station?',
    options: ['Added a second bell tower', 'Covered the brick in stucco and removed the spire', 'Moved the waiting room upstairs'], answer: 1,
    farewell: 'Covered, but not lost — they uncovered it again in 1981. Now I can rest.',
  },
  fan: {
    name: 'The Fan', era: '1960', scene: 'hall', u: 0.185, v: 0.60, artifact: 'ticket',
    intro: 'He was right here! The King himself, on his way to California! I got pushed in the crowd and lost my ticket stub — somewhere under the benches by the mural.',
    waiting: 'Under the benches by the mural. Please!',
    question: 'About how many fans mobbed Elvis Presley at Union Station in 1960?',
    options: ['About 200', 'About 2,000', 'About 20,000'], answer: 1,
    farewell: 'Two thousand of us, screaming! Best day of my life. Thank you, detective!',
  },
};

export const STORY = {
  intro: [
    'Detective. You came. Good.',
    'I am the Stationmaster. I have kept this depot since 1906, long after my last shift.',
    'Six echoes are trapped in these walls, people the station never let go. Each lost something here. Find what they lost, prove you know their story, and they can move on.',
    'Every freed spirit restores a little of the depot’s memory. Wrong answers dim your lanterns, so read the station’s archive cards.',
    'Your first task: the train to Ciudad Juárez is about to leave. Get to the tracks before the whistle. Go!',
  ],
  trainMade: 'You reach the overlook as the whistle blows. The train to Ciudad Juárez pulls away, and someone is still standing on the platform…',
  trainMissed: 'The whistle fades. You missed the train, but someone else was left behind on the platform too…',
  finaleReady: 'All six echoes are at rest. Return to the Stationmaster on Coldwell Street.',
  finale: [
    'You did it, detective.',
    'In 1975 this depot was listed on the National Register of Historic Places. In 1981 its brick was uncovered and its spire rebuilt. Buildings survive because people remember them.',
    'Now you remember it too. Go and see it in person someday.',
  ],
  gameOver: 'Your last lantern flickers out. The echoes go quiet… for now.',
};

export const SCORE = { info: 10, artifact: 25, spiritFirstTry: 100, spiritRetry: 50, trainBase: 40 };
export const TRAIN_SECONDS = 90;
export const MAX_LANTERNS = 3;
