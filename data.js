// Auto-generated Teleperformance-Style Assessment Simulator Data (3 Randomized Forms)
window.TP_FORMS = {
  "A": {
    "code": "Form A",
    "label": "TP Assessment Set 01 (Form A)",
    "conversation": {
      "title": "Customer Call: Delayed Online Order",
      "scenario": "You are a Customer Support Representative. Listen to each line from the caller and reply naturally aloud.",
      "turns": [
        {
          "id": "ca_1",
          "speaker": "Caller",
          "audio": "audio/ca_1.mp3",
          "text": "Hi, I ordered a winter jacket from your store six days ago, and the tracking link still says it has not even shipped yet. What is going on?",
          "keywords": [
            "sorry",
            "apologize",
            "understand",
            "name",
            "order",
            "number",
            "check",
            "help",
            "look"
          ]
        },
        {
          "id": "ca_2",
          "speaker": "Caller",
          "audio": "audio/ca_2.mp3",
          "text": "My order number is 48291, under Sarah Miller. I really need this jacket before my trip on Friday.",
          "keywords": [
            "thank",
            "hold",
            "moment",
            "minute",
            "check",
            "verify",
            "account",
            "friday",
            "trip"
          ]
        },
        {
          "id": "ca_3",
          "speaker": "Caller",
          "audio": "audio/ca_3.mp3",
          "text": "Okay, I can hold for a minute, just please tell me honestly whether it will arrive on time.",
          "keywords": [
            "holding",
            "thank",
            "checked",
            "warehouse",
            "delay",
            "express",
            "shipping",
            "deliver",
            "arrive",
            "thursday",
            "friday",
            "time"
          ]
        },
        {
          "id": "ca_4",
          "speaker": "Caller",
          "audio": "audio/ca_4.mp3",
          "text": "Express shipping at no extra cost sounds fair. Will I get a new tracking link by email?",
          "keywords": [
            "yes",
            "confirm",
            "email",
            "tracking",
            "link",
            "hours",
            "send",
            "receive",
            "sure",
            "definitely"
          ]
        },
        {
          "id": "ca_5",
          "speaker": "Caller",
          "audio": "audio/ca_5.mp3",
          "text": "Alright, that makes me feel much better. Thanks for handling this quickly.",
          "keywords": [
            "welcome",
            "pleasure",
            "anything else",
            "help",
            "great day",
            "good day",
            "safe",
            "trip",
            "calling"
          ]
        }
      ]
    },
    "clozeRepeat": [
      {
        "id": "cl_a1",
        "audio": "audio/cl_a1.mp3",
        "before": "I wanted to call you yesterday,",
        "after": "my phone battery died.",
        "missing": "but",
        "accepted": [
          "but",
          "however",
          "yet"
        ],
        "fullText": "I wanted to call you yesterday, but my phone battery died."
      },
      {
        "id": "cl_a2",
        "audio": "audio/cl_a2.mp3",
        "before": "Please place the customer",
        "after": "hold for one minute.",
        "missing": "on",
        "accepted": [
          "on"
        ],
        "fullText": "Please place the customer on hold for one minute."
      },
      {
        "id": "cl_a3",
        "audio": "audio/cl_a3.mp3",
        "before": "She has worked at this company",
        "after": "five years.",
        "missing": "for",
        "accepted": [
          "for"
        ],
        "fullText": "She has worked at this company for five years."
      },
      {
        "id": "cl_a4",
        "audio": "audio/cl_a4.mp3",
        "before": "We apologize for the",
        "after": "and appreciate your patience.",
        "missing": "inconvenience",
        "accepted": [
          "inconvenience",
          "delay",
          "issue",
          "problem",
          "trouble"
        ],
        "fullText": "We apologize for the inconvenience and appreciate your patience."
      },
      {
        "id": "cl_a5",
        "audio": "audio/cl_a5.mp3",
        "before": "If the link does not work, please",
        "after": "your travel agent.",
        "missing": "contact",
        "accepted": [
          "contact",
          "call",
          "email",
          "message",
          "ask"
        ],
        "fullText": "If the link does not work, please contact your travel agent."
      },
      {
        "id": "cl_a6",
        "audio": "audio/cl_a6.mp3",
        "before": "You will receive a confirmation email",
        "after": "twenty-four hours.",
        "missing": "within",
        "accepted": [
          "within",
          "in"
        ],
        "fullText": "You will receive a confirmation email within twenty-four hours."
      },
      {
        "id": "cl_a7",
        "audio": "audio/cl_a7.mp3",
        "before": "Most of the milk in the fridge",
        "after": "gone bad.",
        "missing": "has",
        "accepted": [
          "has"
        ],
        "fullText": "Most of the milk in the fridge has gone bad."
      },
      {
        "id": "cl_a8",
        "audio": "audio/cl_a8.mp3",
        "before": "Did he inform his manager",
        "after": "the upcoming leave?",
        "missing": "about",
        "accepted": [
          "about",
          "of",
          "regarding"
        ],
        "fullText": "Did he inform his manager about the upcoming leave?"
      }
    ],
    "openSpeaking": [
      {
        "id": "tp_sp_a1",
        "mode": "open",
        "title": "Topic 1: Time Management Under Pressure",
        "prepSeconds": 20,
        "speakSeconds": 65,
        "prompt": "How do you organize your tasks and stay productive when you have multiple deadlines on the same day? Give a real example.",
        "keywords": [
          "organize",
          "tasks",
          "priority",
          "first",
          "focus",
          "deadline",
          "schedule",
          "calm",
          "example",
          "plan",
          "manage",
          "finish"
        ]
      },
      {
        "id": "tp_sp_a2",
        "mode": "open",
        "title": "Topic 2: Modern Communication",
        "prepSeconds": 20,
        "speakSeconds": 65,
        "prompt": "Has instant messaging made workplace communication better or more stressful? Explain both sides and share your opinion.",
        "keywords": [
          "communication",
          "fast",
          "convenient",
          "stress",
          "focus",
          "however",
          "advantage",
          "disadvantage",
          "message",
          "work",
          "opinion",
          "balance"
        ]
      }
    ],
    "emailTask": {
      "id": "tp_em_a",
      "title": "Customer Follow-Up Email: Delayed Order & Express Shipping",
      "durationSec": 240,
      "targetWpm": 30,
      "prompt": "Write a professional email to a customer (Sarah Miller, Order #48291) whose winter jacket was delayed at the warehouse. Apologize sincerely, confirm that her order has been upgraded to free express shipping arriving before Friday, mention that a tracking link will arrive within 24 hours, and close politely.",
      "keywords": [
        "sarah",
        "48291",
        "apologize",
        "sorry",
        "delay",
        "express",
        "shipping",
        "friday",
        "tracking",
        "24",
        "hours"
      ]
    }
  },
  "B": {
    "code": "Form B",
    "label": "TP Assessment Set 02 (Form B)",
    "conversation": {
      "title": "Workplace Call: Team Lead Check-In",
      "scenario": "You are speaking with a hiring manager during a role simulation. Listen to each question and respond naturally aloud.",
      "turns": [
        {
          "id": "cb_1",
          "speaker": "Manager",
          "audio": "audio/cb_1.mp3",
          "text": "Good morning! Thanks for joining today. To start, what interests you most about working in international customer support?",
          "keywords": [
            "help",
            "people",
            "customer",
            "communication",
            "english",
            "skills",
            "problem",
            "solve",
            "career",
            "enjoy",
            "team"
          ]
        },
        {
          "id": "cb_2",
          "speaker": "Manager",
          "audio": "audio/cb_2.mp3",
          "text": "That makes sense. Imagine a caller starts shouting at you because of a billing error they did not cause. What is the very first thing you do?",
          "keywords": [
            "calm",
            "listen",
            "interrupt",
            "empathy",
            "understand",
            "apologize",
            "sorry",
            "frustration",
            "patient"
          ]
        },
        {
          "id": "cb_3",
          "speaker": "Manager",
          "audio": "audio/cb_3.mp3",
          "text": "Good approach. Now suppose the customer demands to speak to a supervisor right away, even though you can solve the issue in two minutes. How do you handle that?",
          "keywords": [
            "explain",
            "save",
            "time",
            "resolve",
            "fix",
            "quickly",
            "check",
            "first",
            "still",
            "transfer",
            "supervisor"
          ]
        },
        {
          "id": "cb_4",
          "speaker": "Manager",
          "audio": "audio/cb_4.mp3",
          "text": "In this role, you will handle phone calls while updating notes on your computer at the same time. How comfortable are you with multitasking under pressure?",
          "keywords": [
            "comfortable",
            "focus",
            "organized",
            "notes",
            "type",
            "listen",
            "practice",
            "manage",
            "calm",
            "pressure"
          ]
        },
        {
          "id": "cb_5",
          "speaker": "Manager",
          "audio": "audio/cb_5.mp3",
          "text": "Great, that covers my questions for now. Do you have any closing thought or question before we wrap up?",
          "keywords": [
            "thank",
            "time",
            "opportunity",
            "excited",
            "forward",
            "training",
            "team",
            "feedback",
            "great day"
          ]
        }
      ]
    },
    "clozeRepeat": [
      {
        "id": "cl_b1",
        "audio": "audio/cl_b1.mp3",
        "before": "The train was delayed",
        "after": "of the heavy rain.",
        "missing": "because",
        "accepted": [
          "because"
        ],
        "fullText": "The train was delayed because of the heavy rain."
      },
      {
        "id": "cl_b2",
        "audio": "audio/cl_b2.mp3",
        "before": "My brother",
        "after": "to London last summer for work.",
        "missing": "went",
        "accepted": [
          "went",
          "traveled",
          "flew",
          "moved"
        ],
        "fullText": "My brother went to London last summer for work."
      },
      {
        "id": "cl_b3",
        "audio": "audio/cl_b3.mp3",
        "before": "Could you please",
        "after": "your email address one more time?",
        "missing": "confirm",
        "accepted": [
          "confirm",
          "repeat",
          "spell",
          "verify",
          "check",
          "share"
        ],
        "fullText": "Could you please confirm your email address one more time?"
      },
      {
        "id": "cl_b4",
        "audio": "audio/cl_b4.mp3",
        "before": "It was very difficult to sleep",
        "after": "the long flight.",
        "missing": "on",
        "accepted": [
          "on",
          "during"
        ],
        "fullText": "It was very difficult to sleep on the long flight."
      },
      {
        "id": "cl_b5",
        "audio": "audio/cl_b5.mp3",
        "before": "He is a quick learner, but he needs to be more",
        "after": "about his work.",
        "missing": "confident",
        "accepted": [
          "confident",
          "careful",
          "focused",
          "serious"
        ],
        "fullText": "He is a quick learner, but he needs to be more confident about his work."
      },
      {
        "id": "cl_b6",
        "audio": "audio/cl_b6.mp3",
        "before": "I completely",
        "after": "why you feel frustrated today.",
        "missing": "understand",
        "accepted": [
          "understand",
          "see"
        ],
        "fullText": "I completely understand why you feel frustrated today."
      },
      {
        "id": "cl_b7",
        "audio": "audio/cl_b7.mp3",
        "before": "All employees must",
        "after": "the safety rules at all times.",
        "missing": "follow",
        "accepted": [
          "follow",
          "obey",
          "respect",
          "check"
        ],
        "fullText": "All employees must follow the safety rules at all times."
      },
      {
        "id": "cl_b8",
        "audio": "audio/cl_b8.mp3",
        "before": "We all decided to travel to Boston",
        "after": "sea.",
        "missing": "by",
        "accepted": [
          "by"
        ],
        "fullText": "We all decided to travel to Boston by sea."
      }
    ],
    "openSpeaking": [
      {
        "id": "tp_sp_b1",
        "mode": "open",
        "title": "Topic 1: Speed vs Empathy in Service",
        "prepSeconds": 20,
        "speakSeconds": 65,
        "prompt": "In customer service, is it more important to solve a call quickly or to make the customer feel heard and valued? Explain your view with reasons.",
        "keywords": [
          "customer",
          "empathy",
          "speed",
          "quality",
          "listen",
          "happy",
          "problem",
          "however",
          "balance",
          "trust",
          "company",
          "solution"
        ]
      },
      {
        "id": "tp_sp_b2",
        "mode": "open",
        "title": "Topic 2: A Lesson Learned",
        "prepSeconds": 20,
        "speakSeconds": 65,
        "prompt": "Describe a mistake or difficult situation you experienced in the past. What happened, how did you handle it, and what did it teach you?",
        "keywords": [
          "remember",
          "happened",
          "mistake",
          "problem",
          "calm",
          "fixed",
          "resolved",
          "learned",
          "experience",
          "should",
          "better",
          "finally"
        ]
      }
    ],
    "emailTask": {
      "id": "tp_em_b",
      "title": "Customer Follow-Up Email: Billing Refund Confirmation",
      "durationSec": 240,
      "targetWpm": 30,
      "prompt": "Write a professional email to a customer (David Clark) who was accidentally charged twice ($150) for a monthly subscription. Apologize for the billing error, confirm that a full refund of $150 has been processed and will appear in 3 to 5 business days, reassure him that his account remains active, and offer further assistance.",
      "keywords": [
        "david",
        "apologize",
        "sorry",
        "billing",
        "charged",
        "150",
        "refund",
        "business",
        "days",
        "active",
        "assistance"
      ]
    }
  },
  "C": {
    "code": "Form C",
    "label": "TP Assessment Set 03 (Form C)",
    "conversation": {
      "title": "Tech Support Call: Home Internet Outage",
      "scenario": "You are a Technical Support Agent. Listen to each statement from the customer and reply naturally aloud.",
      "turns": [
        {
          "id": "cc_1",
          "speaker": "Caller",
          "audio": "audio/cc_1.mp3",
          "text": "Hello? My home internet just died completely twenty minutes ago, and I have an online presentation starting soon!",
          "keywords": [
            "sorry",
            "apologize",
            "understand",
            "help",
            "check",
            "account",
            "name",
            "number",
            "connection",
            "fix"
          ]
        },
        {
          "id": "cc_2",
          "speaker": "Caller",
          "audio": "audio/cc_2.mp3",
          "text": "Sure, my phone number is 555-0194. All the lights on the router are off except a blinking red light.",
          "keywords": [
            "thank",
            "red",
            "light",
            "restart",
            "unplug",
            "router",
            "cable",
            "seconds",
            "check",
            "line",
            "reset"
          ]
        },
        {
          "id": "cc_3",
          "speaker": "Caller",
          "audio": "audio/cc_3.mp3",
          "text": "I already unplugged it for thirty seconds and plugged it back in, and the red light is still blinking.",
          "keywords": [
            "hold",
            "minute",
            "check",
            "line",
            "test",
            "signal",
            "outage",
            "area",
            "reset",
            "system"
          ]
        },
        {
          "id": "cc_4",
          "speaker": "Caller",
          "audio": "audio/cc_4.mp3",
          "text": "Okay, if you run a remote reset from your side, how long will it take before my Wi-Fi comes back online?",
          "keywords": [
            "minutes",
            "five",
            "ten",
            "reset",
            "online",
            "back",
            "stay",
            "confirm",
            "technician",
            "follow"
          ]
        },
        {
          "id": "cc_5",
          "speaker": "Caller",
          "audio": "audio/cc_5.mp3",
          "text": "Oh! The light just turned green and my laptop reconnected! Thank you so much for staying with me.",
          "keywords": [
            "glad",
            "happy",
            "welcome",
            "great",
            "presentation",
            "anything else",
            "help",
            "good luck",
            "great day"
          ]
        }
      ]
    },
    "clozeRepeat": [
      {
        "id": "cl_c1",
        "audio": "audio/cl_c1.mp3",
        "before": "I opened the retail store",
        "after": "nine o'clock yesterday morning.",
        "missing": "at",
        "accepted": [
          "at"
        ],
        "fullText": "I opened the retail store at nine o'clock yesterday morning."
      },
      {
        "id": "cl_c2",
        "audio": "audio/cl_c2.mp3",
        "before": "Although he was very tired, he",
        "after": "the report before midnight.",
        "missing": "finished",
        "accepted": [
          "finished",
          "completed",
          "sent",
          "submitted",
          "wrote"
        ],
        "fullText": "Although he was very tired, he finished the report before midnight."
      },
      {
        "id": "cl_c3",
        "audio": "audio/cl_c3.mp3",
        "before": "Unfortunately, we are unable to",
        "after": "your booking number.",
        "missing": "locate",
        "accepted": [
          "locate",
          "find",
          "verify",
          "check"
        ],
        "fullText": "Unfortunately, we are unable to locate your booking number."
      },
      {
        "id": "cl_c4",
        "audio": "audio/cl_c4.mp3",
        "before": "During rush hour, you should focus",
        "after": "one task at a time.",
        "missing": "on",
        "accepted": [
          "on"
        ],
        "fullText": "During rush hour, you should focus on one task at a time."
      },
      {
        "id": "cl_c5",
        "audio": "audio/cl_c5.mp3",
        "before": "There",
        "after": "several projects that our team completed this month.",
        "missing": "are",
        "accepted": [
          "are",
          "were"
        ],
        "fullText": "There are several projects that our team completed this month."
      },
      {
        "id": "cl_c6",
        "audio": "audio/cl_c6.mp3",
        "before": "I am sorry, I",
        "after": "to attach the invoice to my email.",
        "missing": "forgot",
        "accepted": [
          "forgot"
        ],
        "fullText": "I am sorry, I forgot to attach the invoice to my email."
      },
      {
        "id": "cl_c7",
        "audio": "audio/cl_c7.mp3",
        "before": "They should",
        "after": "checked the package before shipping it.",
        "missing": "have",
        "accepted": [
          "have"
        ],
        "fullText": "They should have checked the package before shipping it."
      },
      {
        "id": "cl_c8",
        "audio": "audio/cl_c8.mp3",
        "before": "Thank you for calling, and",
        "after": "a wonderful day.",
        "missing": "have",
        "accepted": [
          "have"
        ],
        "fullText": "Thank you for calling, and have a wonderful day."
      }
    ],
    "openSpeaking": [
      {
        "id": "tp_sp_c1",
        "mode": "open",
        "title": "Topic 1: Practical Skills vs University Degrees",
        "prepSeconds": 20,
        "speakSeconds": 65,
        "prompt": "Which matters more for building a successful career today: a university degree or practical self-taught skills? Give clear reasons and examples.",
        "keywords": [
          "career",
          "skills",
          "degree",
          "practice",
          "experience",
          "important",
          "however",
          "example",
          "learn",
          "company",
          "both",
          "success"
        ]
      },
      {
        "id": "tp_sp_c2",
        "mode": "open",
        "title": "Topic 2: Ideal Workplace & Leadership",
        "prepSeconds": 20,
        "speakSeconds": 65,
        "prompt": "What qualities make a great manager and a healthy work environment? Describe how good leadership affects a team's performance.",
        "keywords": [
          "manager",
          "leader",
          "respect",
          "support",
          "feedback",
          "team",
          "environment",
          "motivated",
          "communicate",
          "listen",
          "performance",
          "fair"
        ]
      }
    ],
    "emailTask": {
      "id": "tp_em_c",
      "title": "Customer Follow-Up Email: Policy Refusal with Alternative",
      "durationSec": 240,
      "targetWpm": 30,
      "prompt": "Write a polite email to a customer (Daniel Brooks) requesting a cash refund for headphones purchased 45 days ago. Acknowledge his concern, politely explain that the 30-day cash refund window has ended, offer a free replacement unit or a full store credit instead, and ask which option he prefers.",
      "keywords": [
        "daniel",
        "apologize",
        "understand",
        "policy",
        "30",
        "refund",
        "however",
        "replacement",
        "credit",
        "option",
        "prefer"
      ]
    }
  }
};
