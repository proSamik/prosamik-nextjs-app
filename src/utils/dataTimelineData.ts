import { projects } from "@/data/projects";
import { TimePeriod, TimelineEvent } from "@/types/timeline";

const projectSlugsInChronologicalOrder = [
  "prosamik",
  "githubme",
  "onlinedb",
  "tweet-copier",
  "consistency-tracker",
  "freescreenshot",
  "mapyourideas",
  "track-bad-habits",
  "subclip",
  "rankizz",
  "panda-stream",
  "mirror-howl",
];

const projectTimelineEvents: TimelineEvent[] = projectSlugsInChronologicalOrder.map((slug) => {
  const project = projects.find((item) => item.slug === slug);

  if (!project) {
    throw new Error(`Missing project timeline data for ${slug}`);
  }

  return {
    title: project.title,
    description: project.description,
    skills: [],
    projectSlug: project.slug,
  };
});

export const dataTimelineData: TimePeriod[] = [
    // 2025-Present
  {
    yearRange: {
      start: "2025",
      end: "Present",
      description: "The products I have built and shipped during my indie hacking journey"
    },
    events: projectTimelineEvents
  },

    // July 24 - Dec 24
  {
    yearRange: {
      start: "July '24",
      end: "Dec '24",
      description: "A period of learning, challenges, and self-discovery"
    },
    events: [
      {
        title: "Joined and left rtCamp",
        description: "- It is a short-lived tale.\n- I joined there as a Software Engineer (Trainee) on July 15, 2024, and I was learning WordPress development there as it is one of the best WordPress website development agencies.\n- My opinion may differ from other trainees of my batch, but I felt very overworked there, and the main part which I didn’t like there was that we were treated like college kids, and I felt very overworked. The rtCamp I read in their handbook was quite the opposite over there (especially in the training), and since I didn’t do any development in the past 1 year, I was just catching up with the things.\n- I still committed myself to giving at least 1-2 years to see how things would roll out and shifted my gears for growth. But there was a big blocker, and that was Q&A like the viva in college (happened every week or two on the first day of the week), and in preparation for that, I used to give up my weekends and had to work on the week for straight 12 hrs, contrary to the 8 hrs work because I was always left behind, and my work was not always up to their expectations as they had a reputation to maintain and expected the same level of work from me.\n- And due to my low performance over there, I was shifted to PIP of 1 week, and someone who is struggling and trying, one week was very low to submit work as per their expectation, and the difficulties of the modules were also increasing in the meantime.\n- I didn’t do well, so I had to leave on Sep 10, 2024.\n- Well, in that period, I learnt a lot. If I am being completely honest, I started blogging daily about my learning. I got to see how CI/CD works from the outside. I today know every basic thing about git which a developer needs to know. I liked that more compared to WordPress Development, and it made me curious about that.\n- That’s when I decided to debunk every web-related topics after rtCamp.",
        skills: ["#WordPressDevelopment", "#Git", "#CI/CD", "#WebDevelopment"],
        soft_skills: ["#Resilience", "#Adaptability", "#TimeManagement", "#SelfMotivation"]
      },
      {
        title: "Drove and Travelled Around 2000 kms",
        description: "- When I got out of rtCamp, I was completely devastated to see that it actually happened. I took it very personally as I failed over there in a professional setting and was exhausted as I used to work 7 days/week just to get bare minimum marks.\n- So I thought of taking a break and going to my hometown, which is around 500 kms from my place of residence. I drove up and down that route and in my hometown to visit different places as I went there during Durga Puja and Diwali. So I travelled a lot and made some friends over there.\n- I got back to Siliguri, and since there are many hill stations from here, I visited them on my friend’s bike. I can easily say that I drove that bike for around 500-600 kms in total in pursuit of that. I went to Darjeeling 3 times in one single month with different routes, went to Kalimpong, Kurseong, and drove along the roads beside the Teesta river. As a local, you get the benefit when you need some break. \n- During navigation I saw a lot of gaps that AndroidAuto and GoogleMaps together could solve because even bikes today support digital screens",
        skills: ["#AndroidAuto"], // Added AndroidAuto as a tech-related skill
        soft_skills: ["#Exploration", "#Traveling", "#Adaptability"]
      },
      {
        title: "What Happened to Varasi?",
        description: "- I decided not to join Varasi (have to sacrifice Rs. 60,000/month) and invest my time totally in that which builds my foundation for the future.\n- I decided to learn about the web inside and out and share my findings and while sharing in the meantime, I decided to build products that will ship fast instead of over-engineering.",
        skills: ["#WebDevelopment", "#ProductDevelopment", "#FastShipping"],
        soft_skills: ["#SelfDiscipline", "#Focus", "#LongTermThinking"]
      }
    ]
  },

    // 2023-24
  {
    yearRange: {
      start: "2023",
      end: "2024",
      description: "Year full of self doubt"
    },
    events: [
      {
        title: "On-Campus Placement",
        description: "- Before starting out, I took a timeline that I had to get placed in the month of August 2023, and that’s how it all started.\n- Started thinking that the first company which would be coming in that I would be placed because I worked tirelessly and gave my all in the past few years.\n- The D arrived and didn’t portray myself in the best way possible.\n- Rejected at many steps, and when I reached the interview stages, I think these could be the reasons for getting rejections:\n\t- ZS Associates (applied for DAA role and gave an interview like a tech person)\n\t- Mastercard (Round 2 technical, got too nervous when I couldn’t explain a lot)\n\t- Transunion (even I don’t know the reason)\n- 3 times in a row rejection that also occurred within 1 week, compelled me to get placed somehow in the next interview.\n\t- Got placed in Varasi (only one in the college)\n\t- Because it was a Salesforce Dev role job, the bar of competition was low, and evaluating now, even I don’t know how I convinced myself for that role because I had no previous work experience in that field.\n\t- Rs. 8 Lakhs in-hand yearly package with Rs. 12,000 internet cost. (CTC was also 8 Lakhs only)\n\t- The initial joining date was July 2024, but due to business challenges, they shifted the date to Jan 2025.",
        skills: ["#Salesforce", "#Varasi", "#DBMS", "Java"],
        soft_skills: ["#Resilience", "#Adaptability", "#InterviewPreparation","#CampusPlacement"]
      },
      {
        title: "Off-Campus Placement",
        description: "- As I was not satisfied with my previous placements, I looked for new opportunities in different roles and luckily got an interview call from rtCamp (and that’s how it all started).\n- To be honest, I didn’t know about so many concepts of web development before that day, so I looked for rtCamp interview questions on Glassdoor (I looked on Google before every interview) and started preparing the topics.\n- And again, luckily and with a mix of right and wrong answers in the interview, I got selected at rtCamp (Sep 2024).\n- The joining date was Apr ’24 (6 months probation for Rs. 50,000 monthly and in-hand Rs. 1 Lakh monthly offer post probation).\n- Later on, the date shifted to July ’24.\n- And once I got this opportunity, I stopped applying to any other company and left development altogether and focused mainly on BE project and on my health.",
        skills: ["#rtCamp", "#WebDevelopment", "#OffCampusPlacement", "#InterviewPreparation", "#React"]
      },
      {
        title: "Final Year Project",
        description: "- I was making this project from my second year through PBL and mini projects.\n- It was a Smart Parking System using IoT. My vision with this project was to automate parking because in India, we have a lot of parking problems and a lot of human effort goes into parking management.\n- Since I was building this project only for the project and not for shipping, it never came as a foolproof plan; it was always only upto the requirements and nothing else above that.",
        skills: ["#IoTProjects", "#SmartParkingSystem", "#FinalYearProject", "#ProblemSolving", "#EngineeringProjects"]
      },
      {
        title: "Lost Weight: 96 kgs to 80 Kgs",
        description: "- I did all this in a span of 5 months. As I told you, I had some timeline for placements and didn’t do any development, so I thought it was time to take care of my body and started working on that.\n- Gym never appealed to me a lot before, so I took up other sports for that where I enjoyed the process also. So, I learnt Squash (as it was less competitive and crowded in college as it is an expensive game and requires maintenance).\n- Once I became good at Squash, it was hard to convince others to play this game who were at my level (because I played terribly in it). So, I improved my game a lot due to that, but I was still behind many players.\n- So, to keep the fun going, I started playing badminton, which was very competitive and crowded, but I cracked the timing and saw that in the morning (4 a.m. to 6 a.m.) it used to be empty and post 9 p.m. in the night it used to be empty. So, I started playing in those slots and the rest of the time I dedicated to Squash. I was all day playing and trying new sports.\n- I used to walk around 10,000 steps daily in college. Evening walks with friends were the amazing part.\n- I also started running in the last few months of college days (avg 5:40 minutes/km) and recorded each run on Strava to increase my agility in the game because again I was terrible at badminton too, so increasing the stamina and agility gave me some edge to judge opponents and act on them easily.\n- I also went on cycling rides during the weekend, and it was always more than 20 kms. The longest I did in college was 80 kms. With all the running effort, cycling was easy for me.\n- I did utilize my time to the fullest and gave focus on one single goal, and that was to enjoy as much as possible in this journey.\n- And on that note, that’s how my 4 years of college were completed.",
        skills: ["Discipline"],
        soft_skills: ["#WeightLossJourney", "#FitnessTransformation", "#HealthyLifestyle", "#SportsFitness", "#CollegeLife"]
      }
    ]
  },

    // 2022-23
  {
    yearRange: {
      start: "2022",
      end: "2023",
      description: "3rd year of College"
    },
    events: [
      {
        title: "GDSC Lead ’22",
        description: "- I was selected as the Lead of Google Developer Students Club of Army Institute of Technology, Pune.\n- I felt great because I wanted to become one from my first year, and the seniors who have been the campus Lead before, I really admire them till date. The legacy they left to continue was amazing.\n- As a GDSC Lead, you are the PoC for your campus, and there were around 500+ GDSC campuses registered in India at that time, so it was a precious position at that time and gives you a lot of networking ability and open doors for opportunities if you can grab it.\n- When I became Lead, I made friends out of my college and someone who was not from that region, made some regional friends over there and called ourselves the Leads of GDSC Pune.\n- As a Lead, you had a few goals in a year to do. Basically, Google has its own programs to promote such as Android Study Jams, Cloud Study Jams or Arcade, and other programs for Flutter, Angular, and other related Google technologies. \n- We as a Lead were tasked to bring awareness about the program and had to reach certain milestones to be recognized. I still wonder why we didn't promote Golang for Backend technology\n- I myself conducted many study sessions on Android, and there were other domain heads who taught other Google technologies.\n- The programs were focused on one conclusion, and that was Google Solution Challenge where 17 Sustainable Development Goals were the theme for the same.\n- Our college students never made it to the top 50 teams, but I as a Lead pushed a lot to promote each and every program for their self-growth, and due to that, I lost track of my own development time, but it was a great opportunity as we focused on college problems and shortlisted a few pain points and asked students to build solutions on top of it to solve the issue, but due to time constraint, that was never fulfilled successfully.\n- In the end, we were rewarded with a Graduation ceremony at Bangalore, and it was grand, and more than 400 people (estimated) attended that, and the journey as a Lead came to an end.",
        skills: ["#Android", "#Flutter", "#Angular", "#GoogleCloud", "#GoogleTechnologies"],
        soft_skills: ["#Leadership", "#Networking", "#Teamwork", "#TimeManagement", "#SelfMotivation"]
      },
      {
        title: "I&E Cell Secretary ’22",
        description: "- Disclaimer: I really didn’t want to lead this responsibility as I became GDSC Lead by that time, but due to personal commitment the other team members had and due to the legacy we built from the first year itself, I didn’t want it to go into the wrong hands, so I also took the flag of Innovation and Entrepreneurship Cell of AIT and led it with complete responsibility.\n- The problem with GDSC was that it was very uncertain and didn’t know their next step, but in E Cell we had our yearly budget of more than 5 Lakhs at that time and I knew what I could do in this whole year with this kind of budget and what we could plan in the time period.\n- Well, as a Secretary I had a lot of responsibility because our E Cell had shown a lot of growth in the past few years compared to other clubs because we were running it like a startup, so did our responsibilities and for that year we focused on going to inter-college events and reaching out so that the students in our college had the right exposure and opportunities.\n- The favorite part if someone asked me in E Cell then I would say the team we had, it was phenomenal they worked day and night to achieve the tasks which I as Secretary envisioned and they did all of that because they respected me and couldn’t say no to me.\n- We conducted our first physical Startup Saga, since it was the first time and we implemented new ideas altogether for the events and it was uncharted territory for everyone and I would say we did pretty good as a team and it was 90% success and 10% failure. 10% because we changed the judging criteria before asking the judges whether they were comfortable or not, for speaker sessions we had some amazing speakers like unicorn founders, Shark Tank Pitchers, financial experts, career coaches and we couldn’t get more than 200 people in any of the sessions.\n- Apart from that we did pretty good and I really made some good bonding with my juniors over that time.\n- I, as a Secretary, did many other great and worst things, but if I start writing that also over here, then it would make this a long chapter instead of an article. But over the three years, it taught me many things and opened a lot of doors for me.",
        skills: ["#WebDevelopment", "#Design", "#Meetings", "#ProjectManagement", "#Marketing", "StrategyBuilding"], // No tech-related skills for this event
        soft_skills: ["#FinancialPlanning","#Leadership", "#TeamManagement", "#EventPlanning", "#Networking", "#Responsibility"]
      },
      {
        title: "OSS Sponsorship Head ’22",
        description: "- This was offered to me because I was the Joint Sponsorship Head of OSS during the 2021-22 academic year.\n- The sponsorship head had to work only during the Innerve with 25 other members to organize the largest student-driven hackathon.\n- We conducted Innerve 7, and this time we got a lot of sponsorship amount and more than the previous year, and it was more than 3 or 4 Lakhs in monetary and more than 10+ Lakhs in in-kind sponsorship, which includes services like domain name registration, cloud hosting, and other resources which professionals have to pay a hefty amount for, but it was free for the students.\n- Due to my connections in E Cell and exposure to the Alumni network, we got a lot of trust for the sponsorship but couldn’t deliver a few mentioned deliverables, not because I did something wrong, but in the brochure, we had committed to a lot, and in the end, due to the rush of time, we couldn’t deliver the same. It was fixed in Innerve 8 by the juniors by providing the right deliverables for the right amount.",
        skills: ["#SponsorshipManagement", "#LeadGeneration", "#Networking"],
        soft_skills: ["#Leadership", "#Teamwork", "#Negotiation", "#TimeManagement"]
      },
      {
        title: "Internship at Skrolkart",
        description: "- I worked as an app developer for one month in an Alumni’s company.\n- The app idea was amazing; we could order foods not by seeing tags or cards but by seeing the reels, and they targeted local food items over that platform.\n- Since this was a kind of side hustle for the developer, I didn’t get much to do on the app as there were fewer meetings.",
        skills: ["#AppDevelopment", "#MobileDevelopment", "#Swagger"],
        soft_skills: ["#Adaptability", "#SelfLearning", "#TimeManagement"]
      },
      {
        title: "Conducted Startup Saga and Innerve in a gap of 2 weeks",
        description: "- As the academic year was ending, we had to wrap our events, including Solution Challenge submissions, and due to that, they were running in parallel, and as a Secretary, Sponsorship Head, and Lead, I was very overworked, and there were a few days where I had to sacrifice my sleep for straight 48 hours or 36 hours (it was common).\n- And that’s how my 3rd year of college looked.",
        skills: ["#Sprint", "#AllNighters"], // No tech-related skills for this event
        soft_skills: ["#TimeManagement", "#Multitasking", "#Resilience", "#Leadership"]
      }
    ]
  },

    // 2021-22
  {
    yearRange: {
      start: "2021",
      end: "2022",
      description: "Second Year of College"
    },
    events: [
      {
        title: "Grabbed Second Internship",
        description: "- I was not meant to be selected here, but the founder was an alumnus and due to my efforts in coordinating the internship drive for that company due to E Cell and DSA knowledge in Python, I convinced him to select me.\n- Instead of 2 candidates, he hired the third one (me).\n- The role was Web Developer (they used Django).\n- Well, the product they were working on was amazing; they had a good starting point because with LLM, it’s very easy now.\n- Disclaimer: this was my first non-stipend-based internship, and I did learn a lot, but due to the remote setup, I lost interest and felt disconnected.",
        skills: ["#WebDevelopment", "#Django", "#Python", "#DSA"],
        soft_skills: ["#Networking", "#Persuasion", "#SelfLearning"]
      },
      {
        title: "Conducted First Edition of Startup Saga",
        description: "- The event was online as it was during a period of lockdown.\n- I learnt a lot, got to know about some company alumni due to E Cell reach, and closely saw how a sponsorship deal works.\n- That made the first time for E Cell to get its first sponsorship from Aviabird (Ashish sir).",
        skills: ["#WebDevelopment", "#Marketing","#DashboardSetup", "#FinancialManagement"], // No tech-related skills for this event
        soft_skills: ["#EventPlanning", "#Networking", "#SponsorshipManagement"]
      },
      {
        title: "Became Joint Secretary",
        description: "- Due to my interests, track record, and networking in the college, I was selected into different clubs which I really wanted to be a part of. A core member of GDSC and Joint Secretaries for E Cell and OSS.\n- GDSC (Google Developer Students Club), Innovation and Entrepreneurship Cell, Open Source Software Club (OSS Club).\n- I joined them as Joint Secretary (those who help third years organize events and the one who does the real groundwork).",
        skills: ["#Android","#ProductDevelopment", "#LeadGeneration", "#Marketing"], // No tech-related skills for this event
        soft_skills: ["#Leadership", "#Teamwork", "#Networking", "#Responsibility"]
      },
      {
        title: "Joined the College (Offline)",
        description: "- Lockdown was lifted, and we were called to college within a given range of time.\n- I was one of the last ones to report because I was in a dilemma about whether I should join the college anymore or not because I was in a state of constant development. I believed that if I stayed like this, then it would change my life. I thought I could easily become an entrepreneur.\n- But due to the benefit of the doubt, I went to college to explore the real college life, and this event is something which had opened my horizon and I got to know a lot about myself.\n- Confession: Whatever downfall you saw in me regarding tech development, it all started from here, but again, it opened my eyes.",
        skills: ["#Electronics","#Telecommunication"], // No tech-related skills for this event
        soft_skills: ["#SelfDiscovery", "#Adaptability", "#DecisionMaking"]
      },
      {
        title: "Conducted Unnati for the First Time",
        description: "- The first event of E Cell AIT in physical mode, an intra-college event.\n- As I told you, I joined E Cell in the glimmer of hope that I would learn how to run startups. So I saw a gap in college that there was no proper entrepreneurship awareness and ecosystem. So I thought of building one with the team and resources, and I had considered E Cell as the playground for entrepreneurship.\n- I closely saw how to organize events (online and physical), and if today someone asks me the handbook of it, I can easily lend it out.",
        skills: ["#Marketing","#WebsiteDevelopment"], // No tech-related skills for this event
        soft_skills: ["#EventManagement", "#Entrepreneurship", "#Teamwork"]
      },
      {
        title: "Gave My First Pitch",
        description: "- In Unnati, we were simulating “Sell me” in round 1 in 1 minute out of random topics. So our team got “Fan,” and we pitched by telling them that it was an AI fan and so on.\n- It was fun and a public stunt indeed for a shy guy like me who had never done anything random like that before.",
        skills: ["#Pitching"], // No tech-related skills for this event
        soft_skills: ["#PublicSpeaking", "#Creativity", "#Confidence"]
      },
      {
        title: "Internship at Neoperk Technologies",
        description: "- This was my first Android internship with a stipend of Rs. 3000 per month, which I did only for one month.\n- I got information via Internshala, and this was an Android Development role as I had been practicing Android development in the past. They also offered me Rs 1500 for 10 days in advance, but due to personal commitment, I had to leave and returned their money.",
        skills: ["#AndroidDevelopment", "#MobileDevelopment"],
        soft_skills: ["#Adaptability", "#TimeManagement", "#Professionalism"]
      },
      {
        title: "Organized Innerve 6",
        description: "- In 2020, due to its online presence, it made a lot of noise and became the largest student-driven hackathon in India. We were there as Joint Secretaries to continue the legacy.\n- The challenge was that it was in physical mode, but it was the marketing team’s challenge. I was involved as the Joint Sponsorship Head.\n- I was involved in accumulating sponsorship money and, under the guidance of my favorite senior, I got to know everything about event sponsorships. If you ask me for the handbook of it, I can easily provide it to you.\n- My learning here: To be honest, the more effort you put in, the better results you get. Don’t get sponsorship based on deliverables that your team can’t deliver. Because if you deliver the deliverables, there is a possibility that the next year they will sponsor you. But if you don’t, then in the future, they will never associate with you and also with your college because trust is very important here.",
        skills: ["#WritingEmail", "#ColdEmail", "#FundsManagement", "#Brochure"], // No tech-related skills for this event
        soft_skills: ["#SponsorshipManagement", "#EventManagement", "#Leadership", "#Teamwork"]
      }
    ]
  },

    // 2020-21
  {
    yearRange: {
      start: "2020",
      end: "2021",
      description: "First Year of College"
    },
    events: [
      {
        title: "Admission in AIT (15/10/2020)",
        description: "- In the merit list, I got the first mechanical seat, but I didn’t want to pursue it. Not because of job scarcity, but because I wasn’t curious enough to know about automotive working enough.\n- I wanted something related to electronics and computers because I had an interest and was curious enough to know about their working.\n- And on the admission day, due to top students leaving AIT seats, I did get admission in Electronics and Telecommunication (E&TC) branch.",
        skills: ["#DecisionMaking"], // No tech-related skills for this event
        soft_skills: [ "#Curiosity", "#Adaptability"]
      },
      {
        title: "Got Selected in Technical Clubs",
        description: "- Again seeing it from now, it wasn’t a great achievement, but I really felt it when the first shortlisting arrived.\n- I aimed for tech-related clubs as I wanted to expand my knowledge over there and I got shortlisted in the Robotics club and the Technical Board of the college (not because I was good, but they required mass people and I was one of them).",
        skills: ["#WebDevelopment", "StrategyBuilding"], // No tech-related skills for this event
        soft_skills: ["#Networking", "#Curiosity", "#Teamwork"]
      },
      {
        title: "First Internship in the First Year of College",
        description: "- Well, we had our alumnus, Pawan Yadav sir, who was running the Entrepreneurship Development Program and offered an internship in that domain, and it was market research.\n- Market research on “Automation Anywhere”. Since this was my first-ever internship or professional work, I was damn serious about this, and this is what we had to do in a team, and I was the main point of contact and had to communicate the requirements with the team.\n- It not only gave me my first Rs. 1700 internship amount, but it also gave me good networking opportunities with my peers, teachers, and seniors, not at that time but due to the butterfly effect it created.",
        skills: ["#MarketResearch", "#Teamwork", "#Communication"], // No tech-related skills for this event
        soft_skills: [ "#Responsibility", "#Professionalism"]
      },
      {
        title: "Got Selected in E Cell (est. Jan 2021)",
        description: "- Well, it was like all other clubs, but it deserves special mention because from that batch onwards, they started taking first years.\n- Also, it changed my course of life from that day onwards.\n- The reason I wanted to join this Cell was because I wanted to become an entrepreneur and thought this opportunity would unlock the doors for me at that time, so I thought let’s join and learn from there.",
        skills: ["#Presentation", "#Operations"], // No tech-related skills for this event
        soft_skills: ["#Entrepreneurship", "#Networking", "#Curiosity"]
      },
      {
        title: "Made My First App (Dice Roller)",
        description: "- In our college, Android Study Jams were going on, and from childhood, I had a dream of building an app (a little backstory- when I first used the first QWERTY keyboard phone, I was very curious about how these apps are built, especially the Opera web browser), so I signed up for those study sessions.\n- And I aligned my interest in app development for the rest of my college days, so I will say that this also changed the course of my life ahead.",
        skills: ["#Android", "#AppDevelopment"],
        soft_skills: ["#Curiosity", "#SelfLearning", "#Persistence"]
      },
      {
        title: "Top Performer in DSA (Aug 2021)",
        description: "- There was a lot of noise that DSA is very important for placements, and if you don’t do it, then you have to face consequences, and that made me curious about what it is actually?\n- So, I studied DSA in Coding Ninjas and became a top performer in 2 months only after giving day and night learning it, thinking that once I achieved it, I would have a badge of honor, so I became a top performer in it by learning DSA in Python (because I knew someday AI would boom, and I would be required to know the basics).\n- PS: I had a misconception that it is a badge of honor or some milestone, but if you want to be in the tech industry and clear the interview in an orthodox way, then you have to study DSA till your deathbed.",
        skills: ["#DSA", "#Python","OOPs"],
        soft_skills: ["#SelfDiscipline", "#TimeManagement", "#Persistence"]
      }
    ]
  },

  // 2017-20
  {
    yearRange: {
      start: "2017",
      end: "2020",
      description: "Pre-College: A period of preparation"
    },
    events: [
      {
        title: "Secured 10 CGPA in 10th",
        description: "- Seeing it from post-20s, it doesn’t seem like a great achievement, but it was a great feeling at that time.\n- It was something for which I worked hard a lot.",
        skills: ["#Maths", "#Science"], // No tech-related skills for this event
        soft_skills: ["#HardWork", "#Discipline", "#Focus"]
      },
      {
        title: "Took Computer Science in 11th",
        description: "- I was very curious about software. So, I worked very hard to build a foundation on the concepts.\n- I can say post that I didn’t work hard that much in learning to code syntax. That hard work paved my way to learn great things.",
        skills: ["#ComputerScience", "#ProgrammingFundamentals"],
        soft_skills: ["#Curiosity", "#HardWork", "#SelfLearning"]
      },
      {
        title: "2019 - Secured 98 in CS",
        description: "- Well, I scored 84% in overall 12th.\n- 77% in PCM alone.\n- I liked CS more than any subject, and the irony is that I secured 67/100 in Maths (the lowest out of all).",
        skills: ["#ComputerScience", "#ProgrammingFundamentals"],
        soft_skills: ["#Focus", "#HardWork", "#SelfMotivation"]
      },
      {
        title: "2019-2020 - Kota <> Allen",
        description: "- Since I studied Computer Science carefully and didn’t do justice to other subjects, I scored around 80 percentile in the first attempt of JEE Mains. And due to that, I didn’t get an affordable good engineering college (perks of no reservation certificate).\n- So, I thought of doing justice to other subjects and moved to Kota to prepare for the Joint Entrance Examination. I had a lower bar that below Army Institute of Technology, I could not afford to go to an engineering college and prepared like that.",
        skills: ["#Physics", "#Chemistry", "#Maths"], // No tech-related skills for this event
        soft_skills: ["#Resilience", "#Adaptability", "#HardWork", "#Focus"]
      },
      {
        title: "2020 Jan - Cleared JEE Mains in First Attempt",
        description: "- Scored 92.69 percentile, and the jump from 80 percentile to 92 really felt good.\n- I knew that AIT is something I will get easily, so I stopped working hard after that.",
        skills: ["#PCM"], // No tech-related skills for this event
        soft_skills: ["#Resilience", "#Focus", "#SelfMotivation"]
      }
    ]
  }
];
