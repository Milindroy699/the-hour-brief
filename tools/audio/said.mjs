// How the free voice says names and capitals (owner, 2026-12-31: "review and correct pronunciations"). The voice's own guess was read
// for every name in 35 editions; the wrong ones are here in exact sounds (IPA, the way espeak en-gb writes it; ˈ = the stress).
// To add one: put the word and its sounds below, then `node --test tools/audio/test/kokoro.test.mjs`.
export const SAID = {
  // India: companies and places
  Ather: 'ˈeɪθə', Dalal: 'dəlˈɑːl', Adani: 'ɐdˈɑːni', Ambani: 'ʌmbˈɑːni', Bajaj: 'bədʒˈɑːdʒ', Birla: 'bˈɪɹlə', Paytm: 'pˌeɪtˌiːˈɛm', Navi: 'nˈʌvi', IndiGo: 'ˈɪndɪɡˌəʊ', Atomberg: 'ˈatɒmbˌɜːɡ', Aakash: 'ɑːkˈɑːʃ',
  Manipal: 'mˈʌnɪpˌɑːl', Oswal: 'ˈəʊswɑːl', Svatantra: 'svətˈʌntɹə', Yatri: 'jˈɑːtɹi', Yatra: 'jˈɑːtɹɑː', Namma: 'nˈʌmə', Matangi: 'mətˈʌŋɡi', Gaja: 'ɡˈʌdʒə', Trackk: 'tɹˈak', Mahanadi: 'məhˈɑːnədi', Shapoorji: 'ʃəpˈʊədʒi', Pallonji: 'pəlˈɒndʒi',
  Zomato: 'zəmˈɑːtəʊ', Zerodha: 'zɛɹˈəʊdɑː', Nykaa: 'nˈaɪkɑː', Mahindra: 'məhˈɪndɹə', Maruti: 'mˈɑːɹʊti', Vedanta: 'vədˈɑːntə', Infosys: 'ˈɪnfəʊsˌɪs', Bengaluru: 'bˈɛŋɡəlˌuːɹuː', Gurugram: 'ɡˈʊɹuːɡɹˌɑːm', Gujarat: 'ɡˌʊdʒəɹˈɑːt', Hyderabad: 'hˈaɪdɹəbˌɑːd', Bombay: 'bɒmbˈeɪ', Dholera: 'dəʊlˈɛɹə', Tracxn: 'tɹˈakʃən',
  // India: people
  Chandrasekaran: 'tʃˌʌndɹəsˈeɪkəɹən', Bansal: 'bˈʌnsəl', Sachin: 'sˈʌtʃɪn', Kamath: 'kˈɑːməθ', Gopalakrishnan: 'ɡˌəʊpɑːləkɹˈɪʃnən', Krishnamurthy: 'kɹˌɪʃnəmˈʊɹθi', Sitharaman: 'sˌiːθɑːɹˈɑːmən', Srinivasan: 'ʃɹˌiːnɪvˈɑːsən', Ananya: 'ənˈʌnjə', Sagar: 'sˈɑːɡə',
  Alok: 'ɑːlˈəʊk', Ashok: 'ɐʃˈəʊk', Bhagat: 'bˈʌɡət', Venu: 'vˈeɪnuː', Soota: 'sˈuːtə', Prabhu: 'pɹˈʌbuː', Nilekani: 'nɪlˈeɪkəni',
  // the rest of the world
  Evercore: 'ˈɛvəkˌɔː', Modexus: 'məʊdˈɛksəs', Qwen: 'kwˈɛn', Baseten: 'bˈeɪstˌɛn', Cagan: 'kˈeɪɡən', Stratechery: 'stɹətˈɛkəɹi', Amodei: 'ˌɑːmədˈeɪ', Quantinuum: 'kwɒntˈɪnjuːəm', 'Couche-Tard': 'kˌuːʃtˈɑː', Pernod: 'pˈɛənəʊ', Ricard: 'ɹɪkˈɑː', 'Nestlé': 'nˈɛsleɪ', Palo: 'pˈaləʊ',
  Hormuz: 'hɔːmˈuːz', Santander: 'sˌantandˈeə', Xiaomi: 'ʃˈaʊmi', AU10TIX: 'ɔːθˈɛntɪks', Veritas: 'vˈɛɹɪtˌɑːs', Sofina: 'səʊfˈiːnə', Changi: 'tʃˈɑːŋi',
  // capitals that are said as a word
  SEBI: 'sˈɛbi', Sebi: 'sˈɛbi', ICRA: 'ˈɪkɹə', SIDBI: 'sˈɪdbi', EBITDA: 'ˈiːbɪtdˌɑː', ESOP: 'ˈiːsɒp', GLAS: 'ɡlˈas',
  SIM: 'sˈɪm', OYO: 'ˈɔɪəʊ', DRAM: 'dˈiːɹam', NAND: 'nˈand', NIST: 'nˈɪst', GIFT: 'ɡˈɪft', CISA: 'sˈiːsə', ISRO: 'ˈɪsɹəʊ', IRDAI: 'ˈɜːdˌaɪ', JAX: 'dʒˈaks',
  XV: 'fˌɪftˈiːn', III: 'θɹˈiː', II: 'tˈuː',
  // everyday words
  lakh: 'lˈɑːk', rupee: 'ɹuːpˈiː', paise: 'pˈaɪsə', demat: 'dˈiːmat', insurtech: 'ˈɪnʃɔːtˌɛk', Insurtech: 'ˈɪnʃɔːtˌɛk',
};
const AZ = { A: 'eɪ', B: 'biː', C: 'siː', D: 'diː', E: 'iː', F: 'ɛf', G: 'dʒiː', H: 'eɪtʃ', I: 'aɪ', J: 'dʒeɪ', K: 'keɪ', L: 'ɛl', M: 'ɛm', N: 'ɛn', O: 'əʊ', P: 'piː', Q: 'kjuː', R: 'ɑː', S: 'ɛs', T: 'tiː', U: 'juː', V: 'viː', W: 'dʌbəljuː', X: 'ɛks', Y: 'waɪ', Z: 'zɛd' };
// two or three capitals are letters (AI, IPO, FY) unless they are here; four or more are left to the voice unless they are in LONG
const WORDS = new Set('SIM SIP OYO PIN VIX CAT RAM ROM ASA JAX DAM BIO CAR SEA ANT PRO BIG AM AS OR AND THE NOT NEW FOR TO IN ON AT BY OF IS NO UP TIX KEM EKA NEF II III IV XV ARM'.split(' '));
const LONG = 'USPS NBIM HVAC FOMC ICICI ONGC OCBC USDC IRFC NHPC'.split(' ');
const VOWEL = /^[ˈˌ]?[aeiouæɐɑɒɔəɛɜɪʊʌ]/;
const letters = (a) => [...a].map((c, i) => { const p = AZ[c], up = i === a.length - 1 ? 'ˈ' : 'ˌ', at = p.search(/[aeiouæɐɑɒɔəɛɜɪʊʌ]/); return p.slice(0, at) + up + p.slice(at) + (c === 'R' && a[i + 1] && VOWEL.test(AZ[a[i + 1]]) ? 'ɹ' : ''); }).join('');
const NAMES = new RegExp(`(?<![\\p{L}\\p{N}])(${Object.keys(SAID).sort((a, b) => b.length - a.length).join('|')})(?=s?(?![\\p{L}\\p{N}]))`, 'gu');
// "Ather's AI" -> "{Ather|ˈeɪθə}'s {AI|ˌeɪˈaɪ}"; kokoro.py puts the sounds in. A hyphen beside one becomes a space ("AI-driven").
export const withSounds = (t) => t.replace(/\bHCLTech\b/g, 'HCL Tech')
  .replace(NAMES, (m) => `{${m}|${SAID[m]}}`)
  .replace(new RegExp(`\\{[^}]*\\}|\\b(${LONG.join('|')}|[A-Z]{2,3})(?=s?\\b|\\d)`, 'g'), (m, a, at, all) => (!a || (WORDS.has(a) && !/\d/.test(all[at + a.length] || '')) ? m : `{${a}|${letters(a)}}${/\d/.test(all[at + a.length] || '') ? ' ' : ''}`))
  .replace(/(\}(?:['’]?s\b)?)[-–](?=[\p{L}\p{N}{])/gu, '$1 ').replace(/(?<=[\p{L}\p{N}])[-–](?=\{)/gu, ' ');
