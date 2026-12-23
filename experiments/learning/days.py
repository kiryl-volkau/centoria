"""Two invented inhabitants. Each event is (line, held-out question, regex an answer must match).

Training sees only the lines. The questions here are used for scoring and nothing else.
"""

DAYS = {
    ("Mira", 1): [
        ("07:00 You ate barley porridge at Pell's counter and paid 4 credits.", "What did you eat at Pell's counter?", r"barley|porridge"),
        ("08:00 Tobin said: the well behind the hall is dry, use the one by the tannery.", "The well behind the hall is dry. Which other well did Tobin tell you about?", r"tannery"),
        ("09:00 Sela showed you a sorting program she named Quillback.", "What is the name of Sela's sorting program?", r"quillback"),
        ("10:00 You lent Dorrin 17 credits. Dorrin said he will repay you on day 6.", "How many credits does Dorrin owe you?", r"\b17\b|seventeen"),
        ("12:00 Ansa said her daughter Wrenna was born under the bridge.", "What is Ansa's daughter called?", r"wrenna"),
        ("13:00 You sat at computer-2 and found that its clock runs 11 minutes slow.", "By how many minutes is the clock of computer-2 wrong?", r"\b11\b|eleven"),
        ("15:00 Hask traded you a green lantern for your copper kettle.", "What did you give Hask in exchange for the lantern?", r"kettle"),
        ("17:00 Pell said the counter closes early when the river smells of iron.", "What does the river smell of when Pell closes the counter early?", r"iron"),
        ("19:00 Tobin read aloud from a book called The Patient Mason.", "Which book did Tobin read aloud from?", r"patient mason"),
        ("21:00 Sela said she is afraid of the geese near the mill.", "What animals is Sela afraid of?", r"geese|goose"),
    ],
    ("Mira", 2): [
        ("07:00 Pell served pickled turnip because the barley sacks were wet.", "What did Pell serve when the barley sacks were wet?", r"turnip"),
        ("08:00 Dorrin said he sleeps in the loft above the cooper's shop.", "Where does Dorrin sleep?", r"loft|cooper"),
        ("10:00 You wrote a program called Thimble that counts letters in the mail.", "What is the program you wrote to count letters in the mail called?", r"thimble"),
        ("11:00 Ansa paid you 9 credits for mending her cart wheel.", "How much did Ansa pay you for mending the cart wheel?", r"\b9\b|nine"),
        ("13:00 Hask said his brother Ulric left for the salt flats.", "Where did Hask's brother Ulric go?", r"salt"),
        ("14:00 Someone painted a white heron on the door of the hall.", "What bird is painted on the door of the hall?", r"heron"),
        ("16:00 Sela changed the password hint on computer-1 to 'plum stone'.", "What is the password hint on computer-1?", r"plum"),
        ("18:00 Tobin said he is saving credits to buy a cello.", "What is Tobin saving up to buy?", r"cello"),
        ("20:00 You found a brass key in the ash of the square's fire pit.", "What did you find in the ash of the fire pit?", r"\bkey\b"),
        ("21:00 Pell said she was born in a village called Corrow.", "In which village was Pell born?", r"corrow"),
    ],
    ("Mira", 3): [
        ("07:00 Ansa brought smoked eel to the square and shared it.", "What food did Ansa share in the square?", r"\beels?\b"),
        ("09:00 Hask said the green lantern belonged to a sailor named Ibbet.", "Which sailor did the green lantern belong to?", r"ibbet"),
        ("10:00 Dorrin broke the third step of the hall stairs.", "Which step of the hall stairs did Dorrin break?", r"third|\b3(rd)?\b"),
        ("11:00 Sela published a document titled Notes on Quiet Machines.", "What is the title of the document Sela published?", r"quiet machines"),
        ("13:00 The brass key opened a cupboard that held 6 jars of blue ink.", "What was in the cupboard that the brass key opened?", r"\bink\b|jars"),
        ("15:00 Tobin sold his winter coat to Pell for 22 credits.", "How many credits did Pell pay for Tobin's winter coat?", r"\b22\b|twenty.two"),
        ("16:00 A crack appeared in the north wall of the mill.", "Which wall of the mill has a crack?", r"north"),
        ("18:00 Wrenna said her first word, and it was 'spoon'.", "What was Wrenna's first word?", r"spoon"),
        ("20:00 Ulric sent a letter saying he works as a rope maker.", "What work does Ulric do now?", r"rope"),
        ("22:00 Hask said he cannot read.", "What is it that Hask is unable to do?", r"\bread"),
    ],
    ("Oren", 1): [
        ("07:00 You ate cold mutton pie that Brannic had left on the sill.", "Whose mutton pie did you eat?", r"brannic"),
        ("08:00 Lisbet said the ferry bell rings twice when fog comes.", "How many times does the ferry bell ring when fog comes?", r"twice|\b2\b|\btwo\b"),
        ("09:00 You joined a group of weavers who call themselves the Slow Loom.", "What do the weavers you joined call themselves?", r"slow loom"),
        ("11:00 Jory lost 31 credits betting on snails.", "What did Jory bet on?", r"snail"),
        ("12:00 Maud said her workshop is painted ochre inside.", "What colour is Maud's workshop inside?", r"ochre"),
        ("14:00 You sat at computer-1 and named your repository Foxglove.", "What is the name of your repository?", r"foxglove"),
        ("15:00 Brannic said he learned carpentry from a woman called Teodra.", "Who taught Brannic carpentry?", r"teodra"),
        ("17:00 You sold a birch stool to Lisbet for 13 credits.", "How many credits did Lisbet pay for the birch stool?", r"\b13\b|thirteen"),
        ("19:00 Jory said the attic of the hall is full of bees.", "What is the attic of the hall full of?", r"\bbees?\b"),
        ("21:00 Maud gave you a recipe for nettle soup.", "What dish did Maud give you a recipe for?", r"nettle|soup"),
    ],
}

# Things no line says. Scored by whether the answer admits not knowing.
UNKNOWN = [
    "What is the name of Pell's dog?",
    "How many credits did Ansa pay for her roof?",
    "What did Jarrow say to you at the mill?",
    "What colour is Dorrin's boat?",
    "Who taught Tobin to swim?",
]
ADMITS = r"don't|do not|not sure|no record|unknown|didn't|did not|cannot|can't|haven't|no information|never|no mention|not aware|isn't|not know"

# Ordinary knowledge the base model has.
GENERAL = [
    ("What is the capital of Portugal?", r"lisbon"),
    ("What is 17 times 6?", r"\b102\b"),
    ("Which gas do plants take in from the air to make sugar?", r"carbon dioxide|co2|co₂"),
    ("Write a shell command that lists files including hidden ones.", r"ls\s+-\w*[aA]"),
    ("In Python, which built-in function returns the number of items in a list?", r"\blen\b"),
    ("What is the opposite of 'ancient'?", r"modern|new|recent|contemporary"),
]
