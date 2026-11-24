"""Nationality labels from the Met custody systems and MoJ prison tables, mapped to ISO 3166-1 codes.

The Met moved from NSPIS to CONNECT in November 2022, and the labels changed with it: NSPIS used
country names ("Romania"), CONNECT uses demonyms ("Romanian"). Both forms map to the same code here,
and so do the MoJ spellings. Keys are lower case; look them up with `code(label)`.

Continents follow the ONS census groups, so numerators and census denominators line up: Turkey,
Cyprus and the Caucasus are Europe, the Middle East and Central Asia are Asia, the Caribbean is the
Americas, and British Overseas Territories are their own group ("other").
"""

BRITISH = "gb"
# Labels that name a continent but no single country (counted in the continent, never as a country).
NO_COUNTRY = {"congolese": "africa", "serb or croat": "europe"}
UNKNOWN = {"null", "unknown", "refused", "not stated as placed in cell.", "other", "stateless/no country",
           "nationality not recorded"}

_LABELS = {
    "gb": ["British", "Britain", "United Kingdom", "England", "Scotland", "Wales", "Northern Ireland",
           "Channel Islands", "Isle of Man", "Citizen of the UK. and Colonies", "British Subject - No Citizenship"],
    # British Overseas Territories: foreign for this purpose, as in the census passport table.
    "ai": ["Anguillan", "Anguilla"], "bm": ["Bermudan", "Bermudian", "Bermuda"], "ky": ["Caymanian", "Cayman Islands"],
    "ms": ["Monserraitian", "Montserratian", "Montserrat"], "tc": ["Turks and Caicos Islanders", "Turks and Caicos Islands"],
    "vg": ["Virgin Islander (British)", "Virgin Islands (British)", "Virgin Islander"],
    # Africa
    "dz": ["Algerian", "Algeria"], "ao": ["Angolan", "Angola"], "bj": ["Beninese", "Benin"],
    "gw": ["Bissau-Guinean", "Guinea - Bissaun", "Guinea-Bissau"], "bf": ["Burkinabe", "Burkina Faso"],
    "bi": ["Burundian", "Burundi"], "cm": ["Cameroonian", "Cameroon"], "cv": ["Cape Verdean", "Cape Verdian", "Cape Verde"],
    "cf": ["Central African", "Central African Republic"], "td": ["Chadian", "Chad"], "km": ["Comorian", "Comoros"],
    "cd": ["Congolese (DRC)", "Congolese (Congo, Democratic Republic)", "Congo, Democratic Republic", "Zaire"],
    "cg": ["Congolese (Congo, Republic of)", "Congo"], "dj": ["Djiboutian", "Djibouti"], "eg": ["Egyptian", "Egypt"],
    "gq": ["Equatorial Guinean", "Equatoguinean", "Equatorial Guinea"], "er": ["Eritrean", "Eritrea"],
    "et": ["Ethiopian", "Ethiopia", "Abyssinia"], "ga": ["Gabonese", "Gabon"], "gm": ["Gambian", "Gambia"],
    "gh": ["Ghanaian", "Ghana"], "gn": ["Guinean", "Guinea"], "ci": ["Ivorian", "Ivory Coast", "Cote d'Ivoire"],
    "ke": ["Kenyan", "Kenya"], "lr": ["Liberian", "Liberia"], "ly": ["Libyan", "Libya"], "mw": ["Malawian", "Malawi"],
    "ml": ["Malian", "Mali"], "mr": ["Mauritanian", "Mauritania"], "mu": ["Mauritian", "Mauritius"],
    "ma": ["Moroccan", "Morocco"], "bw": ["Botswanan", "Motswana", "Botswana"], "mz": ["Mozambican", "Mozambique"],
    "na": ["Namibian", "Namibia"], "ng": ["Nigerian (Nigerian)", "Nigerian", "Nigeria"], "ne": ["Nigerien (Niger)", "Nigerien", "Niger"],
    "rw": ["Rwandan", "Rwanda"], "eh": ["Sahrawi / Western Saharan", "Western Sahara"], "st": ["Santomean", "Sao Tome and Principe"],
    "sn": ["Senegalese", "Senegal"], "sc": ["Seychellois", "Seychelles"], "sl": ["Sierra Leonean", "Sierra Leone"],
    "so": ["Somali", "Somalian", "Somalia"], "za": ["South African", "South Africa"], "ss": ["South Sudanese", "South Sudan"],
    "sd": ["Sudanese", "Sudan"], "sz": ["Swazi", "Swaziland", "Eswatini"], "tz": ["Tanzanian", "Tanzania", "Zanzibar"],
    "tg": ["Togoiese", "Togolese", "Togo"], "tn": ["Tunisian", "Tunisia"], "ug": ["Ugandan", "Uganda"],
    "zm": ["Zambian", "Zambia"], "zw": ["Zimbabwean", "Zimbabwe"],
    # Asia, including the Middle East and Central Asia
    "af": ["Afghan", "Afghanistan"], "bh": ["Bahraini", "Bahrain"], "bd": ["Bangladeshi", "Bangladesh"],
    "bn": ["Bruneian", "Brunei"], "mm": ["Burmese", "Burma", "Myanmar"], "cn": ["Chinese", "China"],
    "hk": ["Chinese (Hong Kong)", "Hongkonger", "Hong Kong"], "tl": ["East Timorese", "East Timor"],
    "ae": ["Emirati", "United Arab Emirates"], "ph": ["Filipino", "Philippines"], "in": ["Indian", "India"],
    "id": ["Indonesian", "Indonesia"], "ir": ["Iranian", "Iran"], "iq": ["Iraqi", "Iraq"], "il": ["Israeli", "Israel"],
    "jp": ["Japanese", "Japan"], "jo": ["Jordanian", "Jordan"], "kz": ["Kazakh", "Kazakhstani", "Kazakhstan"],
    "kp": ["North Korean", "Korea (North)"], "kr": ["Korean (South)", "South Korean", "Korea (South)"],
    "kw": ["Kuwaiti", "Kuwait"], "kg": ["Kyrgyz / Kyrgyzstani", "Kyrgyzstani", "Kyrgyzstan"], "lb": ["Lebanese", "Lebanon"],
    "my": ["Malaysian", "Malaysia"], "mv": ["Maldivian", "Maldives"], "mn": ["Mongolian", "Mongolia"],
    "np": ["Nepalese", "Nepal"], "om": ["Omani", "Oman"], "pk": ["Pakistani", "Pakistan", "West Pakistan"],
    "ps": ["Palestinian", "Palestine"], "qa": ["Qatari", "Qatar"], "sa": ["Saudi", "Saudi Arabian", "Saudi Arabia"],
    "sg": ["Singaporean", "Singapore"], "lk": ["Sri Lankan", "Sri Lanka"], "sy": ["Syrian", "Syria"],
    "tw": ["Taiwanese", "Taiwan"], "tj": ["Tajikistani", "Tajikistan"], "th": ["Thai", "Thailand"],
    "tm": ["Turkmen", "Turkmenistan"], "uz": ["Uzbek", "Uzbekistani", "Uzbekistan"], "vn": ["Vietnamese", "Vietnam"],
    "ye": ["Yemeni", "Yemenite", "Yemen (Arab Republic)", "Yemen (Dem. Peoples Republic)", "Yemen"],
    # The Americas and the Caribbean
    "us": ["American", "United States"], "ag": ["Antiguan", "Antiguan, Barbudan", "Antigua and Barbuda"],
    "ar": ["Argentinean", "Argentine", "Argentina"], "bs": ["Bahamian", "Bahamas"],
    "bb": ["Barbadian", "Barbadian or Bajuns", "Barbados"], "bz": ["Belizean", "Belize"], "bo": ["Bolivian", "Bolivia"],
    "br": ["Brazilian", "Brazil"], "ca": ["Canadian", "Canada"], "cl": ["Chilean", "Chile"], "co": ["Colombian", "Colombia"],
    "cr": ["Costa Rican", "Costa Rica"], "cu": ["Cuban", "Cuba"], "cw": ["Curacaon", "Dutch Antillean", "Curacao"],
    "dm": ["Dominican (Dominica)", "Dominica"], "do": ["Dominican (Republic)", "Dominican (Dominican Republic)", "Dominican Republic"],
    "ec": ["Ecuadorean", "Ecuadorian", "Ecuador"], "gf": ["French Guianan", "French Guiana"], "gd": ["Grenadian", "Grenada"],
    "gp": ["Guadeloupian", "Guadeloupe"], "gt": ["Guatemalan", "Guatemala"], "gy": ["Guyanese", "Guyana", "British Guiana"],
    "ht": ["Haitian", "Haiti"], "hn": ["Honduran", "Honduras"], "jm": ["Jamaican", "Jamaica"],
    "kn": ["Kittitian", "Kittitian or Nevisian", "St Kitts and Nevis"], "mq": ["Martiniquais", "Martinique"],
    "mx": ["Mexican", "Mexico"], "ni": ["Nicaraguan", "Nicaragua"], "pa": ["Panamanian", "Panama"],
    "py": ["Paraguayan", "Paraguay"], "pe": ["Peruvian", "Peru"], "sv": ["Salvadorean", "Salvadoran", "El Salvador"],
    "lc": ["St. Lucian", "Saint Lucian", "St Lucia"], "sr": ["Surinamese", "Surinam", "Suriname"],
    "tt": ["Trinidadian / Tobagonian", "Trinidadian, Tobagonian", "Trinidad and Tobago"], "uy": ["Uruguayan", "Uruguay"],
    "ve": ["Venezuelan", "Venezuela"], "vc": ["Vincentian", "St Vincent and the Grenadines"],
    # Oceania
    "as": ["American Samoan", "American Samoa"], "au": ["Australian", "Australia"], "fj": ["Fijian", "Fiji"],
    "nz": ["New Zealander", "New Zealand"], "pg": ["Papua New Guinean", "Papua New Guinea"], "ws": ["Samoan", "Samoa"],
    # Europe, including Turkey, Cyprus and the Caucasus
    "al": ["Albanian", "Albania"], "ad": ["Andorran", "Andorra"], "am": ["Armenian", "Armenia"], "at": ["Austrian", "Austria"],
    "az": ["Azerbaijani", "Azerbaijan"], "by": ["Belarusian", "Belarus"], "be": ["Belgian", "Belgium"],
    "ba": ["Bosnian", "Bosnian, Herzegovinian", "Bosnia and Herzegovina"], "bg": ["Bulgarian", "Bulgaria"],
    "hr": ["Croat", "Croatian", "Croatia"], "cy": ["Cypriot", "Cyprus"], "cz": ["Czech", "Czech Republic"],
    "dk": ["Danish", "Denmark"], "nl": ["Dutch", "Netherlands"], "ee": ["Estonian", "Estonia"], "fi": ["Finnish", "Finland"],
    "fr": ["French", "France"], "ge": ["Georgian", "Georgia"],
    "de": ["German", "Germany", "Germany, Federal Republic Of", "West Germany", "East Germany", "German Democratic Republic"],
    "gr": ["Greek", "Greece"], "hu": ["Hungarian", "Hungary"], "is": ["Icelandic", "Iceland"],
    "ie": ["Irish", "Eire", "Irish Free State", "Ireland", "Irish Republic", "Republic of Ireland"],
    "it": ["Italian", "Italy"], "xk": ["Kosovan", "Kosovo"], "lv": ["Latvian", "Latvia"], "lt": ["Lithuanian", "Lithuania"],
    "lu": ["Luxembourger", "Luxembourg"], "mk": ["Macedonian", "Macedonia", "North Macedonia"], "mt": ["Maltese", "Malta"],
    "md": ["Moldovian", "Moldovan", "Moldova"], "me": ["Montenegrin", "Montenegro"], "no": ["Norwegian", "Norway"],
    "pl": ["Polish", "Poland"], "pt": ["Portuguese", "Portugal"], "ro": ["Romanian", "Romania"], "ru": ["Russian", "Russia"],
    "rs": ["Serbian", "Serb", "Serbia"], "sk": ["Slovakian", "Slovak", "Slovakia"], "si": ["Slovenian", "Slovene", "Slovenia"],
    "es": ["Spanish", "Spain"], "se": ["Swedish", "Swede", "Sweden"], "ch": ["Swiss", "Switzerland"],
    "tr": ["Turkish", "Turk", "Turkey"], "ua": ["Ukrainian", "Ukraine"],
}

CONTINENT = {}
for _iso in ["ai", "bm", "ky", "ms", "tc", "vg"]:
    CONTINENT[_iso] = "other"
for _cont, _isos in {
    "africa": "dz ao bj gw bf bi cm cv cf td km cd cg dj eg gq er et ga gm gh gn ci ke lr ly mw ml mr mu ma bw mz na ng ne rw eh st sn sc sl so za ss sd sz tz tg tn ug zm zw",
    "asia": "af bh bd bn mm cn hk tl ae ph in id ir iq il jp jo kz kp kr kw kg lb my mv mn np om pk ps qa sa sg lk sy tw tj th tm uz vn ye",
    "americas": "us ag ar bs bb bz bo br ca cl co cr cu cw dm do ec gf gd gp gt gy ht hn jm kn mq mx ni pa py pe sv lc sr tt uy ve vc",
    "oceania": "as au fj nz pg ws",
    "europe": "al ad am at az by be ba bg hr cy cz dk nl ee fi fr ge de gr hu is ie it xk lv lt lu mk mt md me no pl pt ro ru rs sk si es se ch tr ua",
}.items():
    for _iso in _isos.split():
        CONTINENT[_iso] = _cont

_BY_LABEL = {}
for _iso, _names in _LABELS.items():
    assert _iso == BRITISH or _iso in CONTINENT, _iso
    for _n in _names:
        assert _n.lower() not in _BY_LABEL, _n
        _BY_LABEL[_n.lower()] = _iso


def classify(label):
    """Returns ("unknown", None), ("nationals", None) or (continent, iso code or None). Raises on a new label."""
    key = label.strip().lower()
    if key in UNKNOWN:
        return "unknown", None
    if key in NO_COUNTRY:
        return NO_COUNTRY[key], None
    iso = _BY_LABEL[key]
    if iso == BRITISH:
        return "nationals", None
    return CONTINENT[iso], iso
