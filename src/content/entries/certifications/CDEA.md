---
title: Certified Detection Engineering Associate
date: 2026-12-04
permalink: /certifications/CDEA/
image: /assets/images/cdea.png
---
# My Honest Review
---
<img width="400" height="400" alt="CDEA badge" src="/assets/images/cdea.png" />

---
## Background
---
The Certified Detection Engineering Associate (CDEA) is a hands-on certification for anyone looking to get their hands dirty with detection engineering. It starts with the fundamentals and gets into writing Sigma and YARA rules, working with Zeek, and using threat intelligence to figure out what to hunt for.

I initially bought the course because I’d been exploring detection engineering for about a year. I’d done some research and built a few detections in my own lab, and somewhere along the way I realized this was the kind of work I wanted to do for a living.

One thing I’ve honestly found as a student is that it’s hard to find structured, hands-on detection engineering training outside of working on a security team. A lot of my learning up to that point was me picking something I’d done in an offensive lab, figuring out what logs it left behind, and trying to write a detection for it. So having a course that walks you through the process and gives you an environment to practice in is pretty awesome. Props to Centri for putting something like this out there.

## **Some Stuff About the Exam**
---
The exam gives you 24 hours and puts you in an environment where you’re working through investigations for multiple customers. You’ll use threat intelligence, write and test rules, push them through Git, and use the results to answer questions about what happened. I’d describe a lot of the exam as threat hunting with detection engineering mixed in. You spend a good amount of time figuring out what evidence would actually get you the result need before you even know what rule you want to write.

I ended up finishing in about four hours and passing with a 100%, but having prior experience with my projects definitely helped.

![CDEA passed with a score of 100%](/assets/images/hundredpercent.png)

## **My Tips**
---
I’d get comfortable with the whole workflow before taking the exam. Write a rule, test it, push it, and look at the output. If you’ve only practiced writing rules in an editor, it’s worth doing the Git and RuleChecker parts in the CJDE Playground too so you’re comfortable figuring out where things went wrong when you get an empty result.

I’d also read through the threat intel reports before you start writing anything. They give you good places to start, but I definitely spent some time chasing things just because they looked interesting. If you get stuck, go back and read what the question is actually asking you to find. In my case, I could’ve saved myself a decent amount of time if I’d done that earlier LOL.

## **Final Thoughts**
---
Overall, I’d recommend the CDEA to anyone who’s done some SOC or blue team training and wants to get more practice writing their own detections. After BTL1, I wanted more time on the part where you take something you learned during an investigation and figure out how you’d catch it again. The CDEA gave me a structured way to practice that across endpoint logs, memory, and network data.

I still think the best way to get better at this is to pick a technique you’re curious about, see what telemetry you have for it, and try writing something that catches it. That’s what I was already doing in my lab before the course, and it’s probably what I’ll go right back to doing after this.