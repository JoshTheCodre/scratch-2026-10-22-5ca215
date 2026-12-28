// Universities and polytechnics, each campus with the neighbourhoods its students usually rent in.
// "Near UNIPORT" shows adverts in those areas. Area lists are starting points: confirm and
// extend them with local agents and student unions as real listings come in.
//
// Some universities have more than one campus, often in different towns (UNN in Nsukka and
// Enugu, LASU in Ojo, Epe and Ikeja). Each campus is its own entry, so a student picks the
// one they attend; `uni` ties a university's campuses together.

export interface Campus {
  slug: string
  /** The university or polytechnic, shared by all its campuses: "unn". */
  uni: string
  /** What students call this campus: "UNIPORT", "UNN Enugu". */
  short: string
  /** Full name, naming the campus when there are several: "University of Nigeria, Enugu campus". */
  name: string
  /** This campus, for universities with several: "Enugu campus (UNEC)". */
  site?: string
  /** City slug from locations.ts. */
  city: string
  /** Off-campus neighbourhoods, closest first. */
  areas: string[]
  /** Extra words people type in search, lowercase. */
  aliases?: string[]
  /** Words that pick this campus when the university is named: "UNN … Enugu", "BUK old site". */
  siteWords?: string[]
}

type One = Omit<Campus, 'uni' | 'site' | 'siteWords'>
/** A university or polytechnic with a single campus. */
const one = (c: One): Campus => ({ ...c, uni: c.slug })

type Site = { slug: string; short?: string; site: string; name: string; city: string; areas: string[]; aliases?: string[]; siteWords?: string[] }
/** A university with several campuses; the first is the main one and answers to the university's own name. */
function several(u: { uni: string; short: string; aliases?: string[] }, ...sites: Site[]): Campus[] {
  return sites.map((s, i) => ({
    slug: s.slug,
    uni: u.uni,
    short: s.short ?? u.short,
    name: s.name,
    site: s.site,
    city: s.city,
    areas: s.areas,
    aliases: i === 0 ? [...(u.aliases ?? []), ...(s.aliases ?? [])] : s.aliases,
    siteWords: s.siteWords,
  }))
}

export const CAMPUSES: Campus[] = [
  // Rivers
  one({ slug: 'uniport', short: 'UNIPORT', name: 'University of Port Harcourt', city: 'port-harcourt', areas: ['Choba', 'Alakahia', 'Aluu'] }),
  one({ slug: 'rsu', short: 'RSU', name: 'Rivers State University', city: 'port-harcourt', areas: ['Nkpolu', 'Mile 3', 'Diobu'], aliases: ['rsust'] }),
  one({ slug: 'iaue', short: 'IAUE', name: 'Ignatius Ajuru University of Education', city: 'port-harcourt', areas: ['Rumuolumeni', 'Iwofe'], aliases: ['ignatius ajuru'] }),

  // Lagos
  ...several(
    { uni: 'unilag', short: 'UNILAG' },
    { slug: 'unilag', site: 'Akoka (main campus)', name: 'University of Lagos', city: 'lagos', areas: ['Akoka', 'Yaba', 'Bariga', 'Onike'], siteWords: ['akoka'] },
    {
      slug: 'unilag-idi-araba', short: 'UNILAG Idi-Araba', site: 'Idi-Araba (College of Medicine)', name: 'University of Lagos, College of Medicine, Idi-Araba',
      city: 'lagos', areas: ['Idi-Araba', 'Surulere', 'Mushin'], aliases: ['cmul', 'luth', 'unilag college of medicine'], siteWords: ['idi araba', 'college of medicine', 'luth'],
    },
  ),
  one({ slug: 'yabatech', short: 'YABATECH', name: 'Yaba College of Technology', city: 'lagos', areas: ['Yaba', 'Onike', 'Ebute Metta'], aliases: ['yaba tech'] }),
  ...several(
    { uni: 'lasu', short: 'LASU' },
    { slug: 'lasu', site: 'Ojo (main campus)', name: 'Lagos State University', city: 'lagos', areas: ['Ojo', 'Iba', 'Okokomaiko'], siteWords: ['ojo'] },
    { slug: 'lasu-epe', short: 'LASU Epe', site: 'Epe campus', name: 'Lagos State University, Epe campus', city: 'lagos', areas: ['Epe'], siteWords: ['epe'] },
    {
      slug: 'lasu-ikeja', short: 'LASU Ikeja', site: 'Ikeja (College of Medicine)', name: 'Lagos State University College of Medicine, Ikeja',
      city: 'lagos', areas: ['Ikeja GRA', 'Alausa', 'Oregun'], aliases: ['lasucom', 'lasuth'], siteWords: ['ikeja', 'college of medicine', 'lasuth'],
    },
  ),
  one({
    slug: 'lasustech', short: 'LASUSTECH', name: 'Lagos State University of Science and Technology', city: 'ikorodu', areas: ['Odogunyan', 'Agric', 'Ikorodu Town'],
    aliases: ['laspotech', 'lagos state polytechnic', 'lagos state poly'],
  }),

  // Oyo
  one({ slug: 'ui', short: 'UI', name: 'University of Ibadan', city: 'ibadan', areas: ['Agbowo', 'Bodija', 'Samonda', 'Orogun', 'Ojoo'] }),
  one({ slug: 'lautech', short: 'LAUTECH', name: 'Ladoke Akintola University of Technology', city: 'ogbomosho', areas: ['Under G', 'Adenike', 'Stadium'], aliases: ['ladoke akintola'] }),
  one({ slug: 'polyibadan', short: 'Poly Ibadan', name: 'The Polytechnic, Ibadan', city: 'ibadan', areas: ['Sango', 'Mokola'], aliases: ['the polytechnic ibadan', 'ibadan poly', 'ibadan polytechnic'] }),

  // Ogun
  one({ slug: 'funaab', short: 'FUNAAB', name: 'Federal University of Agriculture, Abeokuta', city: 'abeokuta', areas: ['Camp', 'Isolu', 'Alabata'], aliases: ['unaab'] }),
  one({ slug: 'oou', short: 'OOU', name: 'Olabisi Onabanjo University', city: 'ago-iwoye', areas: ['Ago-Iwoye Town', 'Oru-Ijebu'], aliases: ['olabisi onabanjo'] }),
  one({ slug: 'tasued', short: 'TASUED', name: 'Tai Solarin University of Education', city: 'ijebu-ode', areas: ['Ijagun', 'Ijebu-Ode Town'], aliases: ['tai solarin'] }),
  one({ slug: 'mapoly', short: 'MAPOLY', name: 'Moshood Abiola Polytechnic', city: 'abeokuta', areas: ['Ojere', 'Asero'], aliases: ['moshood abiola polytechnic'] }),

  // Osun, Ondo, Ekiti, Kwara
  one({ slug: 'oau', short: 'OAU', name: 'Obafemi Awolowo University', city: 'ile-ife', areas: ['OAU Area', 'Asherifa', 'Mayfair', 'Lagere'] }),
  one({ slug: 'futa', short: 'FUTA', name: 'Federal University of Technology, Akure', city: 'akure', areas: ['South Gate', 'Apatapiti', 'Oba-Ile'] }),
  one({ slug: 'aaua', short: 'AAUA', name: 'Adekunle Ajasin University, Akungba', city: 'akungba', areas: ['Akungba Town'], aliases: ['adekunle ajasin'] }),
  one({ slug: 'eksu', short: 'EKSU', name: 'Ekiti State University', city: 'ado-ekiti', areas: ['Osekita', 'Iworoko Road', 'Adebayo'], aliases: ['unad'] }),
  ...several(
    { uni: 'fuoye', short: 'FUOYE' },
    { slug: 'fuoye', site: 'Oye (main campus)', name: 'Federal University Oye-Ekiti', city: 'oye-ekiti', areas: ['Oye Town'], siteWords: ['oye'] },
    { slug: 'fuoye-ikole', short: 'FUOYE Ikole', site: 'Ikole campus', name: 'Federal University Oye-Ekiti, Ikole campus', city: 'ikole', areas: ['Ikole Town'], siteWords: ['ikole'] },
  ),
  one({ slug: 'unilorin', short: 'UNILORIN', name: 'University of Ilorin', city: 'ilorin', areas: ['Tanke', 'Oke-Odo', 'Fate'] }),

  // Edo, Delta, Bayelsa
  ...several(
    { uni: 'uniben', short: 'UNIBEN' },
    { slug: 'uniben', site: 'Ugbowo (main campus)', name: 'University of Benin', city: 'benin-city', areas: ['Ugbowo', 'Ekosodin', 'BDPA', 'Uselu'], siteWords: ['ugbowo'] },
    { slug: 'uniben-ekenwan', short: 'UNIBEN Ekenwan', site: 'Ekenwan campus', name: 'University of Benin, Ekenwan campus', city: 'benin-city', areas: ['Ekenwan Road'], siteWords: ['ekenwan'] },
  ),
  one({ slug: 'aau', short: 'AAU', name: 'Ambrose Alli University', city: 'ekpoma', areas: ['Ekpoma Town', 'Emaudo', 'Ujemen', 'Ihumudumu'], aliases: ['ambrose alli'] }),
  one({ slug: 'auchipoly', short: 'Auchi Poly', name: 'Auchi Polytechnic', city: 'auchi', areas: ['Iyakpi', 'Auchi Town', 'Jattu'], aliases: ['auchi polytechnic'] }),
  one({ slug: 'delsu', short: 'DELSU', name: 'Delta State University, Abraka', city: 'abraka', areas: ['Abraka Town', 'Oria', 'Urhuoka', 'Ajalomi'], aliases: ['delta state university'] }),
  one({ slug: 'fupre', short: 'FUPRE', name: 'Federal University of Petroleum Resources, Effurun', city: 'warri', areas: ['Ugbomro', 'Effurun'] }),
  one({ slug: 'ndu', short: 'NDU', name: 'Niger Delta University', city: 'amassoma', areas: ['Amassoma Town'], aliases: ['niger delta university'] }),

  // South East
  ...several(
    { uni: 'unn', short: 'UNN' },
    { slug: 'unn', site: 'Nsukka (main campus)', name: 'University of Nigeria, Nsukka', city: 'nsukka', areas: ['University Area', 'Odenigbo', 'Odim', 'Hilltop'], siteWords: ['nsukka'] },
    { slug: 'unn-enugu', short: 'UNN Enugu', site: 'Enugu campus (UNEC)', name: 'University of Nigeria, Enugu campus', city: 'enugu', areas: ['Ogui', 'Uwani', 'Achara Layout'], aliases: ['unec'], siteWords: ['enugu'] },
  ),
  ...several(
    { uni: 'esut', short: 'ESUT' },
    { slug: 'esut', site: 'Agbani (main campus)', name: 'Enugu State University of Science and Technology', city: 'enugu', areas: ['Agbani'], siteWords: ['agbani'] },
    {
      slug: 'esut-parklane', short: 'ESUT Parklane', site: 'Parklane (College of Medicine)', name: 'ESUT College of Medicine, Parklane', city: 'enugu',
      areas: ['GRA', 'Independence Layout'], siteWords: ['parklane', 'park lane', 'college of medicine'],
    },
  ),
  ...several(
    { uni: 'unizik', short: 'UNIZIK', aliases: ['nau', 'nnamdi azikiwe'] },
    { slug: 'unizik', site: 'Awka (main campus)', name: 'Nnamdi Azikiwe University', city: 'awka', areas: ['Ifite', 'Temp Site', 'Okpuno'], siteWords: ['awka'] },
    {
      slug: 'unizik-nnewi', short: 'UNIZIK Nnewi', site: 'Nnewi (College of Health Sciences)', name: 'Nnamdi Azikiwe University, Nnewi campus', city: 'nnewi',
      areas: ['Okofia', 'Nnewichi', 'Otolo'], aliases: ['nauth'], siteWords: ['nnewi'],
    },
  ),
  one({ slug: 'futo', short: 'FUTO', name: 'Federal University of Technology, Owerri', city: 'owerri', areas: ['Eziobodo', 'Ihiagwa', 'Umuchima'] }),
  one({ slug: 'imsu', short: 'IMSU', name: 'Imo State University', city: 'owerri', areas: ['Aladinma', 'Ikenegbu'] }),
  one({ slug: 'fpno', short: 'FPNO', name: 'Federal Polytechnic Nekede', city: 'owerri', areas: ['Nekede', 'Ihiagwa'], aliases: ['nekede poly', 'fed poly nekede', 'federal poly nekede'] }),
  one({ slug: 'mouau', short: 'MOUAU', name: 'Michael Okpara University of Agriculture, Umudike', city: 'umuahia', areas: ['Umudike', 'Ndoro'], aliases: ['michael okpara'] }),
  one({ slug: 'absu', short: 'ABSU', name: 'Abia State University, Uturu', city: 'uturu', areas: ['Uturu Town', 'Okigwe Road'], aliases: ['abia state university'] }),
  one({ slug: 'ebsu', short: 'EBSU', name: 'Ebonyi State University', city: 'abakaliki', areas: ['Presco', 'Kpirikpiri'], aliases: ['ebonyi state university'] }),

  // South South
  ...several(
    { uni: 'uniuyo', short: 'UNIUYO' },
    { slug: 'uniuyo', site: 'Main campus (Nwaniba Road)', name: 'University of Uyo', city: 'uyo', areas: ['Nwaniba Road', 'Use Offot'], siteWords: ['main campus', 'nwaniba'] },
    { slug: 'uniuyo-town', short: 'UNIUYO town campus', site: 'Town campus (Ikpa Road)', name: 'University of Uyo, town campus', city: 'uyo', areas: ['Ikpa Road'], siteWords: ['town campus', 'ikpa'] },
  ),
  one({ slug: 'unical', short: 'UNICAL', name: 'University of Calabar', city: 'calabar', areas: ['Etta Agbor', 'Marian', 'Ekpo Abasi'] }),

  // North Central and FCT
  ...several(
    { uni: 'uniabuja', short: 'UniAbuja' },
    { slug: 'uniabuja', site: 'Main campus', name: 'University of Abuja', city: 'gwagwalada', areas: ['University Area', 'Dagiri'], siteWords: ['main campus'] },
    { slug: 'uniabuja-mini', short: 'UniAbuja mini campus', site: 'Mini campus', name: 'University of Abuja, mini campus', city: 'gwagwalada', areas: ['Gwagwalada Town'], siteWords: ['mini campus'] },
  ),
  one({ slug: 'unijos', short: 'UNIJOS', name: 'University of Jos', city: 'jos', areas: ['Bauchi Road', 'Naraguta', 'Angwan Rukuba'] }),
  ...several(
    { uni: 'futminna', short: 'FUTMINNA', aliases: ['fut minna'] },
    { slug: 'futminna', site: 'Gidan Kwano (main campus)', name: 'Federal University of Technology, Minna', city: 'minna', areas: ['Gidan Kwano'], siteWords: ['gidan kwano', 'gk'] },
    { slug: 'futminna-bosso', short: 'FUTMINNA Bosso', site: 'Bosso campus', name: 'Federal University of Technology, Minna, Bosso campus', city: 'minna', areas: ['Bosso', 'Maitumbi', 'Tunga'], siteWords: ['bosso'] },
  ),
  ...several(
    { uni: 'fulokoja', short: 'FULOKOJA' },
    { slug: 'fulokoja', site: 'Felele (permanent site)', name: 'Federal University Lokoja', city: 'lokoja', areas: ['Felele', 'Lokongoma'], siteWords: ['felele', 'permanent site'] },
    { slug: 'fulokoja-adankolo', short: 'FULOKOJA Adankolo', site: 'Adankolo campus', name: 'Federal University Lokoja, Adankolo campus', city: 'lokoja', areas: ['Adankolo', 'Ganaja'], siteWords: ['adankolo'] },
  ),
  one({ slug: 'paau', short: 'PAAU', name: 'Prince Abubakar Audu University, Anyigba', city: 'anyigba', areas: ['Anyigba Town'], aliases: ['ksu', 'kogi state university', 'prince abubakar audu'] }),
  one({ slug: 'jostum', short: 'JOSTUM', name: 'Joseph Sarwuan Tarka University, Makurdi', city: 'makurdi', areas: ['North Bank'], aliases: ['uam', 'fuam', 'university of agriculture makurdi'] }),
  one({ slug: 'nsuk', short: 'NSUK', name: 'Nasarawa State University, Keffi', city: 'keffi', areas: ['Keffi Town'], aliases: ['nasarawa state university'] }),

  // North West
  ...several(
    { uni: 'abu', short: 'ABU', aliases: ['ahmadu bello'] },
    { slug: 'abu', site: 'Samaru (main campus)', name: 'Ahmadu Bello University', city: 'zaria', areas: ['Samaru', 'Sabon Gari'], siteWords: ['samaru'] },
    { slug: 'abu-kongo', short: 'ABU Kongo', site: 'Kongo campus', name: 'Ahmadu Bello University, Kongo campus', city: 'zaria', areas: ['Kongo', 'Tudun Wada', 'GRA'], siteWords: ['kongo'] },
  ),
  one({ slug: 'kadpoly', short: 'KADPOLY', name: 'Kaduna Polytechnic', city: 'kaduna', areas: ['Tudun Wada'], aliases: ['kaduna poly', 'kaduna polytechnic'] }),
  ...several(
    { uni: 'buk', short: 'BUK', aliases: ['bayero'] },
    { slug: 'buk', site: 'New campus (main)', name: 'Bayero University Kano', city: 'kano', areas: ['Rijiyar Zaki'], siteWords: ['new site', 'new campus'] },
    { slug: 'buk-old', short: 'BUK old campus', site: 'Old campus', name: 'Bayero University Kano, old campus', city: 'kano', areas: ['Kabuga'], aliases: ['buk old site'], siteWords: ['old site', 'old campus'] },
  ),
  one({ slug: 'fud', short: 'FUD', name: 'Federal University Dutse', city: 'dutse', areas: ['Dutse Town', 'Takur'] }),
  one({ slug: 'fudma', short: 'FUDMA', name: 'Federal University Dutsin-Ma', city: 'dutsin-ma', areas: ['Dutsin-Ma Town'] }),

  // North East
  ...several(
    { uni: 'atbu', short: 'ATBU', aliases: ['abubakar tafawa balewa'] },
    { slug: 'atbu', site: 'Gubi (main campus)', name: 'Abubakar Tafawa Balewa University', city: 'bauchi', areas: ['Gubi'], siteWords: ['gubi'] },
    { slug: 'atbu-yelwa', short: 'ATBU Yelwa', site: 'Yelwa campus', name: 'Abubakar Tafawa Balewa University, Yelwa campus', city: 'bauchi', areas: ['Yelwa', 'Federal Lowcost'], siteWords: ['yelwa'] },
  ),
  one({ slug: 'unimaid', short: 'UNIMAID', name: 'University of Maiduguri', city: 'maiduguri', areas: ['Bama Road', 'Bulumkutu'] }),
  one({ slug: 'mautech', short: 'MAUTECH', name: 'Modibbo Adama University, Yola', city: 'yola', areas: ['Girei', 'Bachure', 'Jimeta'], aliases: ['modibbo adama', 'futy'] }),
  one({ slug: 'adsu', short: 'ADSU', name: 'Adamawa State University, Mubi', city: 'mubi', areas: ['Mubi Town', 'Lokuwa'] }),
  one({ slug: 'gsu', short: 'GSU', name: 'Gombe State University', city: 'gombe', areas: ['Tudun Wada', 'Pantami'], aliases: ['gombe state university'] }),
  one({ slug: 'fuwukari', short: 'FUW', name: 'Federal University Wukari', city: 'wukari', areas: ['Wukari Town'], aliases: ['fuwukari'] }),
]

const index = new Map(CAMPUSES.map((c) => [c.slug, c]))
export const campusBySlug = (slug?: string | null) => (slug ? index.get(slug) : undefined)
export const campusesIn = (city: string) => CAMPUSES.filter((c) => c.city === city)
/** The university's other campuses, for "also at" links. */
export const otherCampuses = (c: Campus) => CAMPUSES.filter((x) => x.uni === c.uni && x.slug !== c.slug)
/** The university's own short name (its main campus's): "UNN" for UNN Enugu. */
export const uniShort = (c: Campus) => CAMPUSES.find((x) => x.uni === c.uni)!.short
/** What a list row or select option says: "UNN Enugu · Enugu campus (UNEC)", or just "UNIPORT". */
export const campusOption = (c: Campus) => (c.site ? `${c.short} · ${c.site}` : c.short)

/** Search words for each campus: short name, full name and aliases, lowercase. */
export const CAMPUS_KEYS: { key: string; campus: Campus }[] = CAMPUSES.flatMap((c) =>
  [c.short, c.name, ...(c.aliases ?? [])].map((k) => ({ key: k.toLowerCase(), campus: c })),
).sort((a, b) => b.key.length - a.key.length)
