import { LOCAL_AUDIO_REGISTRY } from '@/data/localAudioRegistry';
import type { Collection, Track } from '@/types/music';

export type DownloadedArtistProfile = {
  id: string;
  name: string;
  artwork: string;
};

export type DownloadedArtistItem = {
  id: string;
  name: string;
  artwork: string;
  fallbackArtwork: string;
  trackCount: number;
};

export const DOWNLOADED_ARTIST_PROFILES: Record<string, DownloadedArtistProfile> = {
  "ainvyu": {
    "id": "58ZkExGvvXkT3aVkTTruaw",
    "name": "ainvyu",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab676161000051745c0d9f70ed31cb28fa3d7728"
  },
  "apro": {
    "id": "779Q9oJXqbVHN4DbtTYa6O",
    "name": "APRO",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab6761610000517416f3b23db523b0831e5c3d80"
  },
  "arctic monkeys": {
    "id": "7Ln80lUS6He07XvHI8qqHH",
    "name": "Arctic Monkeys",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab676161000051747da39dea0a72f581535fb11f"
  },
  "beabadoobee": {
    "id": "35l9BRT7MXmM8bv2WDQiyB",
    "name": "beabadoobee",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab676161000051748724b689605796e605b6b439"
  },
  "bic runga": {
    "id": "3R8AurcQVHkialifehVKXV",
    "name": "Bic Runga",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174ab1badbcf0a610a39da6a266"
  },
  "bleachers": {
    "id": "2eam0iDomRHGBypaDQLwWI",
    "name": "Bleachers",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab676161000051742a2ced96a8df71b0dca06a19"
  },
  "bôa": {
    "id": "5jTtGLk1mGFMY5lQOvJYUj",
    "name": "bôa",
    "artwork": "https://image-cdn-fa.spotifycdn.com/image/ab67616100005174d699423e4d35ff7a7fb66b7d"
  },
  "bruno major": {
    "id": "0hDjKSKjl1DC7ovYTDJHe8",
    "name": "Bruno Major",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab676161000051745b43a1fdff498297feb1d128"
  },
  "chappell roan": {
    "id": "7GlBOeep6PqTfFi59PTUUN",
    "name": "Chappell Roan",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174d258ecb0d66244e6300bcf64"
  },
  "charli xcx": {
    "id": "25uiPmTg16RbhZWAqwLBy5",
    "name": "Charli xcx",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab676161000051746fa76436a2bba83b9f1d6fd1"
  },
  "cigarettes after sex": {
    "id": "1QAJqy2dA3ihHBFIHRphZj",
    "name": "Cigarettes After Sex",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab676161000051742e08fd554de35c3ef1db7fd9"
  },
  "clairo": {
    "id": "3l0CmX0FuQjFxr8SK7Vqag",
    "name": "Clairo",
    "artwork": "https://image-cdn-fa.spotifycdn.com/image/ab676161000051744804c4a44c85afea1a72d1bd"
  },
  "coco & clair clair": {
    "id": "5FkMS3KgG0cjiRm250NFTJ",
    "name": "Coco & Clair Clair",
    "artwork": "https://image-cdn-fa.spotifycdn.com/image/ab67616100005174b361346db3b8af98c6b55194"
  },
  "colde": {
    "id": "3VQDqjQ4wJyw8PzpGdlZpB",
    "name": "Colde",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab676161000051744547457b3f3ddc2c3b88405e"
  },
  "conan gray": {
    "id": "4Uc8Dsxct0oMqx0P6i60ea",
    "name": "Conan Gray",
    "artwork": "https://image-cdn-fa.spotifycdn.com/image/ab676161000051744c2b62d4748524454a6f99b0"
  },
  "cuco": {
    "id": "2Tglaf8nvDzwSQnpSrjLHP",
    "name": "Cuco",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab6761610000517435869fcd31b5d3252d636595"
  },
  "cults": {
    "id": "3Oim8XBPbznAa8Jj8QzNc8",
    "name": "Cults",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab6761610000517492ec52fb43fbd4d2511a9d1d"
  },
  "cykim": {
    "id": "2X35vslJoAwfxLhu3wAdjq",
    "name": "cykim",
    "artwork": "https://image-cdn-fa.spotifycdn.com/image/ab676161000051747d1e470369f377634f227fff"
  },
  "d.ear": {
    "id": "0WzStLpjrpXOXFeK4QE8ns",
    "name": "d.ear",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e023e3eb54b0842a353b2a7ec00"
  },
  "damdamgugu": {
    "id": "09PT6wPBfwQA9vQ7zSKK8p",
    "name": "Damdamgugu",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174f7625289ef61d0a94b171d62"
  },
  "daniel": {
    "id": "1eZ0sjIrNuSNiZSfjTYgi6",
    "name": "DANIEL",
    "artwork": "https://image-cdn-fa.spotifycdn.com/image/ab67616100005174ea14000354d6364d2bcb4c9f"
  },
  "danny l harle": {
    "id": "1PNvaesh1mkKZucGhBuqgD",
    "name": "Danny L Harle",
    "artwork": "https://image-cdn-fa.spotifycdn.com/image/ab676161000051747ed91d57fba528500cf15bb3"
  },
  "deaton chris anthony": {
    "id": "1n8hLoV90OhFCYXLtCD659",
    "name": "Deaton Chris Anthony",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab676161000051748b5e540840d269294bea9129"
  },
  "dent may": {
    "id": "34me8hAxavRmcDIwhxa3b7",
    "name": "Dent May",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab676161000051749e21095fa6c110ad924624a6"
  },
  "disney": {
    "id": "3xvaSlT4xsyk6lY1ESOspO",
    "name": "Disney",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab6761610000517422b3ecab62e376db39013a41"
  },
  "dosii": {
    "id": "41lcf5k3PkUdxupYLkcjCd",
    "name": "dosii",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174a89e9e2dcd0a0b294fa96eb3"
  },
  "el michels affair": {
    "id": "0cLrgpG3pW4MX4nD8h6qCc",
    "name": "El Michels Affair",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab676161000051746ca476b9b61c6a4c3574af1b"
  },
  "eyedress": {
    "id": "3XxNRirzbjfLdDli06zMaB",
    "name": "Eyedress",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174b1693f731eacb1e3f294a120"
  },
  "faye webster": {
    "id": "5szilpXHcwOqnyKLqGco5j",
    "name": "Faye Webster",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab676161000051744935804c2a7f4d6a22525607"
  },
  "frank ocean": {
    "id": "2h93pZq0e7k5yf4dywlkpM",
    "name": "Frank Ocean",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174ee3123e593174208f9754fab"
  },
  "george clanton": {
    "id": "1G5v3lpMz7TeoW0yGpRQHr",
    "name": "George Clanton",
    "artwork": "https://image-cdn-fa.spotifycdn.com/image/ab67616100005174803fcf5ca41d460fcbc8e61c"
  },
  "green day": {
    "id": "7oPftvlwr6VrsViSDV7fJY",
    "name": "Green Day",
    "artwork": "https://image-cdn-fa.spotifycdn.com/image/ab676161000051746ff0cd5ef2ecf733804984bb"
  },
  "hanuel": {
    "id": "5W87E8NmLc9OQwqwJlVVIk",
    "name": "hanuel",
    "artwork": "https://image-cdn-fa.spotifycdn.com/image/ab6761610000517488736d60a2fefcd165e45e8b"
  },
  "harry styles": {
    "id": "6KImCVD70vtIoJWnq6nGn3",
    "name": "Harry Styles",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174e309f8c3056a59f20d0968ca"
  },
  "hayley williams": {
    "id": "6Rx1JKzBrSzoKQtmbVmBnM",
    "name": "Hayley Williams",
    "artwork": "https://image-cdn-fa.spotifycdn.com/image/ab67616100005174195bd87b60599b7a3f19abf1"
  },
  "hnata": {
    "id": "2SeuwGHnHYfUmvUOMzc23O",
    "name": "HNATA",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174c4321bf6ed57bfd3bd980072"
  },
  "iluna": {
    "id": "1CFjJMSXKmctvTXBA6uQkE",
    "name": "iluna",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174c89c91f01a61875a614a4aba"
  },
  "iv of spades": {
    "id": "4k9wp4ipHdA1bu1T4x1ZTG",
    "name": "IV OF SPADES",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174685c2b62146a5ef569b29bb4"
  },
  "jaehyun": {
    "id": "0qQI2kmsvSe2ex9k94T5vu",
    "name": "JAEHYUN",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174b1300fcdeb3f107cb34a402f"
  },
  "jakob": {
    "id": "4ub2v80S4RIceZRGnlhjTr",
    "name": "Jakob",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab6761610000517442bcb1cfe0ba7288887124e7"
  },
  "jeon jin hee": {
    "id": "7MnWezV00qoqnc9aeG0gxg",
    "name": "Jeon Jin Hee",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174b653dc5979515dbe56639952"
  },
  "jordana": {
    "id": "5Bw9kFNhy019e4IBCJZlzw",
    "name": "Jordana",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174856b7f7308eff9c24c17cb88"
  },
  "jungumul": {
    "id": "2UBgP3zLVbeYiHs8b5aLDb",
    "name": "jungumul",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174c0ea9849e6cc9766ecab3903"
  },
  "justin": {
    "id": "0JyJ6hyu6CYpX6AKH9e5bv",
    "name": "justin",
    "artwork": "https://image-cdn-fa.spotifycdn.com/image/ab67616100005174008b02f816235790539e4631"
  },
  "kali uchis": {
    "id": "1U1el3k54VvEUzo3ybLPlM",
    "name": "Kali Uchis",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab6761610000517437cfef7964da2f1b983b0279"
  },
  "lamp": {
    "id": "0rFHElzeddB9ymDjgpBENX",
    "name": "Lamp",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab676161000051740200ae3b8094a3b795e51f59"
  },
  "lana del rey": {
    "id": "00FQb4jTyendYWaN8pK0wa",
    "name": "Lana Del Rey",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174b99cacf8acd5378206767261"
  },
  "laufey": {
    "id": "7gW0r5CkdEUMm42w9XpyZO",
    "name": "Laufey",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174c751deb23ed62e7cadfb669a"
  },
  "leehi": {
    "id": "7cVZApDoQZpS447nHTsNqu",
    "name": "LEEHI",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab676161000051743c34da519a773ed07b3d9c44"
  },
  "lizzy mcalpine": {
    "id": "1GmsPCcpKgF9OhlNXjOsbS",
    "name": "Lizzy McAlpine",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab676161000051743f8e736157f7fe8e34dc5f7d"
  },
  "mac demarco": {
    "id": "3Sz7ZnJQBIHsXLUSo0OQtM",
    "name": "Mac DeMarco",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174c9aca5b6d4c528caf75e8a1d"
  },
  "magdalena bay": {
    "id": "1oPRcJUkloHaRLYx0olBLJ",
    "name": "Magdalena Bay",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab676161000051748257ff04aaf62d848030efeb"
  },
  "manchester orchestra": {
    "id": "5wFXmYsg3KFJ8BDsQudJ4f",
    "name": "Manchester Orchestra",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab676161000051748bf8e3c416c4c167d69e05f9"
  },
  "mazzy star": {
    "id": "37w38cCSGgKLdayTRjna4W",
    "name": "Mazzy Star",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab676161000051740d2c80ce808454e642e849e6"
  },
  "mitski": {
    "id": "2uYWxilOVlUdk4oV9DvwqK",
    "name": "Mitski",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174af731fe1a006c29152075c89"
  },
  "mura masa": {
    "id": "5Q81rlcTFh3k6DQJXPdsot",
    "name": "Mura Masa",
    "artwork": "https://image-cdn-fa.spotifycdn.com/image/ab676161000051743aca38c42551f532b6fefc16"
  },
  "nathaniel constantin": {
    "id": "5Jc99vrEyk7RZVYglf9E3r",
    "name": "Nathaniel Constantin",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174c48ea8e8198551c770b3631a"
  },
  "no rome": {
    "id": "6auWB5YAlcKaHyrbTH66nd",
    "name": "No Rome",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab6761610000517488e49511f9b13acedb3dff89"
  },
  "oasis": {
    "id": "2DaxqgrOhkeH0fpeiQq2f4",
    "name": "Oasis",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab6761610000517423a08396d484aa0e81d73527"
  },
  "olivia rodrigo": {
    "id": "1McMsnEElThX1knmY4oliG",
    "name": "Olivia Rodrigo",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174b14eb4dcfd2f3858bed06e44"
  },
  "over october": {
    "id": "1hMAGfvamVXuSWBFQRFMeq",
    "name": "Over October",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab676161000051741590618312e10deed4e8178c"
  },
  "paramore": {
    "id": "74XFHRwlV6OrjEM0A2NCMF",
    "name": "Paramore",
    "artwork": "https://image-cdn-fa.spotifycdn.com/image/ab67616100005174b10c34546a4ca2d7faeb8865"
  },
  "phoebe bridgers": {
    "id": "1r1uxoy19fzMxunt3ONAkG",
    "name": "Phoebe Bridgers",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab676161000051746e2d4ab2b84463aa4c349311"
  },
  "phoenix": {
    "id": "1xU878Z1QtBldR7ru9owdU",
    "name": "Phoenix",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174722051daeb10119e2e039724"
  },
  "pinkpantheress": {
    "id": "78rUTD7y6Cy67W1RVzYs7t",
    "name": "PinkPantheress",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab676161000051746bf10d74063b45938f5d8656"
  },
  "pryvt": {
    "id": "2EoyTW14yqnbqmk90NjbLT",
    "name": "PRYVT",
    "artwork": "https://image-cdn-fa.spotifycdn.com/image/ab67616100005174012e40962788790bb7b60f75"
  },
  "rejjie snow": {
    "id": "3lLHpTOJ11tWiUNGYN14gt",
    "name": "Rejjie Snow",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174445a187695b168f852c77e0d"
  },
  "robert smith": {
    "id": "6G7P2EzH5A36ujN9VPm4B0",
    "name": "Robert Smith",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174e5d676647719d22502e61356"
  },
  "rosh": {
    "id": "0LUslAzY15dTKikpKbTHiW",
    "name": "rosh",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174e883698be2e8bd3b3caf3d73"
  },
  "saturra": {
    "id": "1xPIxfFsY5QMOPvpA2qljN",
    "name": "saturra",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab6761610000517455acba3864f89be5e02c505a"
  },
  "sg lewis": {
    "id": "0GG2cWaonE4JPrjcCCQ1EG",
    "name": "SG Lewis",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174e902aac7237fe43f1fb6bdfe"
  },
  "shelly": {
    "id": "4z1P9QhvHGEJzPhQAjXYPE",
    "name": "Shelly",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab6761610000517493643d9743b7f45fc6eabe05"
  },
  "sixpence none the richer": {
    "id": "0lJlKQvuM2Sd9DPPyUXcHg",
    "name": "Sixpence None The Richer",
    "artwork": "https://image-cdn-fa.spotifycdn.com/image/ab676161000051742ebb0ae40f1aa370bbacf74d"
  },
  "suki waterhouse": {
    "id": "5GGJosGMs08YEmKTZJe1fL",
    "name": "Suki Waterhouse",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab676161000051741696da72cfcb968be92b84d4"
  },
  "taylor swift": {
    "id": "06HL4z0CvFAxyc27GXpf02",
    "name": "Taylor Swift",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab6761610000517412184bdd29403de54cb9d9c7"
  },
  "the 1975": {
    "id": "3mIj9lX2MWuHmhNCA7LSCW",
    "name": "The 1975",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab676161000051740c6e752cbb1e6d1416970f5a"
  },
  "the cranberries": {
    "id": "7t0rwkOPGlDPEhaOcVtOt9",
    "name": "The Cranberries",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab676161000051749d7ed10720669900a0649c98"
  },
  "the garden": {
    "id": "4UVlSeEFDPmlkYKaRMRoOz",
    "name": "The Garden",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab6761610000517456f3a6b185c5fcfebfc72aad"
  },
  "the goo goo dolls": {
    "id": "2sil8z5kiy4r76CRTXxBCA",
    "name": "The Goo Goo Dolls",
    "artwork": "https://image-cdn-fa.spotifycdn.com/image/ab67616100005174e7b66b8c4ba729848574df7a"
  },
  "the marías": {
    "id": "2sSGPbdZJkaSE2AbcGOACx",
    "name": "The Marías",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174af586afa2b397f1288683a76"
  },
  "the neighbourhood": {
    "id": "77SW9BnxLY8rJ0RciFqkHh",
    "name": "The Neighbourhood",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174df0b5ac84376a0a4b2166816"
  },
  "the poles": {
    "id": "7isCii8IZOBPInAYFn2n5Q",
    "name": "The Poles",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab676161000051740e17d1c79bede5f8c163708d"
  },
  "the ridleys": {
    "id": "03KZ3tIgA3DSCU4o8PahVG",
    "name": "The Ridleys",
    "artwork": "https://image-cdn-fa.spotifycdn.com/image/ab67616100005174be646d8cf532c40cd1f4345b"
  },
  "tv girl": {
    "id": "0Y6dVaC9DZtPNH4591M42W",
    "name": "TV Girl",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174d80695211689a9c8c3fee3b0"
  },
  "wallows": {
    "id": "0NIPkIjTV8mB795yEIiPYL",
    "name": "Wallows",
    "artwork": "https://image-cdn-fa.spotifycdn.com/image/ab67616100005174fde4e7d59f6d8868e2ffdaf5"
  },
  "wave to earth": {
    "id": "5069JTmv5ZDyPeZaCCXiCg",
    "name": "wave to earth",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab6761610000517411fa75d331351ecfc2e93faf"
  },
  "wavy": {
    "id": "1OFmtxGqmk075mMtlKWVRV",
    "name": "WAVY",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e02a2644de936b6a48a87dffaa6"
  },
  "yaeji": {
    "id": "2RqrWplViWHSGLzlhmDcbt",
    "name": "Yaeji",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab67616100005174aef33b88f5b94d146953650b"
  },
  "yung kai": {
    "id": "6zO1dZ40fTZ5hY9NnnRJSk",
    "name": "yung kai",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab676161000051741407ae93a2f527eefc82dfe3"
  },
  "落日飛車 sunset rollercoaster": {
    "id": "7BqRcZsHYYQeqMAOp7e532",
    "name": "落日飛車 Sunset Rollercoaster",
    "artwork": "https://image-cdn-ak.spotifycdn.com/image/ab6761610000517417dd503b5c1841cd238c9aa7"
  }
};

export function splitTrackArtists(artistField: string): string[] {
  return artistField
    .split(/,\s*/)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function isTrackDownloaded(track: Track): boolean {
  return Boolean(track.localAudioKey && LOCAL_AUDIO_REGISTRY[track.localAudioKey]);
}

export function getDownloadedArtistProfile(
  artistName: string,
): DownloadedArtistProfile | undefined {
  return DOWNLOADED_ARTIST_PROFILES[artistName.trim().toLowerCase()];
}

export function buildDownloadedArtists(playlists: Collection[]): DownloadedArtistItem[] {
  const seenKeys = new Set<string>();
  const map = new Map<
    string,
    { id: string; name: string; artwork: string; fallbackArtwork: string; trackCount: number }
  >();

  for (const playlist of playlists) {
    for (const track of playlist.tracks) {
      if (!isTrackDownloaded(track) || !track.localAudioKey) continue;
      if (seenKeys.has(track.localAudioKey)) continue;
      seenKeys.add(track.localAudioKey);

      const seenArtistsInTrack = new Set<string>();
      for (const token of splitTrackArtists(track.artist)) {
        const lower = token.toLowerCase();
        if (seenArtistsInTrack.has(lower)) continue;
        seenArtistsInTrack.add(lower);

        const existing = map.get(lower);
        if (existing) {
          existing.trackCount += 1;
          if (!existing.fallbackArtwork && track.artwork) {
            existing.fallbackArtwork = track.artwork;
          }
        } else {
          const profile = getDownloadedArtistProfile(token);
          map.set(lower, {
            id: profile?.id ?? `artist-${lower}`,
            name: profile?.name ?? token,
            artwork: profile?.artwork ?? '',
            fallbackArtwork: track.artwork || '',
            trackCount: 1,
          });
        }
      }
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => b.trackCount - a.trackCount || a.name.localeCompare(b.name),
  );
}

export function getDownloadedTracksForArtist(
  playlists: Collection[],
  artistName: string,
): Track[] {
  const target = artistName.trim().toLowerCase();
  if (!target) return [];

  const seenKeys = new Set<string>();
  const tracks: Track[] = [];

  for (const playlist of playlists) {
    for (const track of playlist.tracks) {
      if (!isTrackDownloaded(track) || !track.localAudioKey) continue;
      if (seenKeys.has(track.localAudioKey)) continue;

      const matches = splitTrackArtists(track.artist).some(
        (token) => token.toLowerCase() === target,
      );
      if (!matches) continue;

      seenKeys.add(track.localAudioKey);
      tracks.push(track);
    }
  }

  return tracks;
}
