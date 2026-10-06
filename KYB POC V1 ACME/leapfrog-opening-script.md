Leapfrog Demo — Opening Script
"How FrankieOne works" · replaces the Miro board

Screen: Workflow Builder, design view, zoomed to fit. Nothing showing as run or failed.

 

 

1. Frame
Before we go into the platform, I'll show you how FrankieOne works using a real workflow.

Then we'll look at it from two angles:

what your team sees once a customer has been through it,
and how you'd improve that onboarding over time.
 

 

2. Data in
This is where your data arrives.

Your systems, your onboarding app or your CRM send us the customer's details through our API.

That can be an individual or a business. We call both of those entities.

And not just who they are. You can send context about the application too: the product they're applying for, their source of funds, the channel they came through. These are your own risk attributes, and they come in right here, at the start.

 

 

3. What a workflow is
Once an entity arrives, we run a workflow.

A workflow is a series of checks. You can turn each one on or off, change the order, and choose which provider or data source sits behind each step.

Most of our customers run five or six workflows for different segments, for example a light one for a basic account and a stricter one for a larger loan.

 

 

4. Walk the workflow
First, a blocklist check. Is this someone you never want to onboard? That's very useful for stopping bots and repeat offenders.

And a duplicate check, to make sure we haven't already onboarded this person.

 

Then their phone, email and device. Are they suspiciously new? A three-day-old email address is a classic sign of fraud.

 

Next, the Face Match, Liveness & Document Check. The customer photographs their ID and takes a live selfie. We check the document itself for signs of tampering, match the face to it, and use liveness to make sure it's a real person, not a deepfake. Coming soon, the face can also be checked against the government's Face Verification Service, FVS.

In this workflow everyone does this. It's thorough, but it means every customer gets that friction, including the good ones.

Hold that thought.

 

Then we verify their identity against trusted data sources.

Behind this one step there can be a cascade. If we can't find someone in the first source, we try a second, then a third as a backup, so we can confirm they exist in more than one database.

 

Then AML: are they a politically exposed person, are they on a sanctions list, and is there adverse media about them?

 

Everything we've learned adds up here, in the risk assessment.

 

Every check adds points. For this customer, nothing on the blocklist, so plus nothing. Their email address is 3,000 days old, about eight years: a good sign, so plus nothing. Their ID was issued in New Zealand: plus 10. And they're a family member of a local politically exposed person: plus 15.

That adds up to 25, which is still low risk.

 

But that's for an everyday account. Say the same customer is applying for a credit card instead.

The product came in with her details at the start, and a credit card carries more risk. So she starts 15 points higher, before a single check has run.

Same checks, same results, but now she's on 40. Medium risk.

 

The workflow can take a different path depending on the risk level, and send a customer down a different set of checks.

 

Remember the face match and liveness step that everyone does? What if only the risky customers did it?

More good customers would get through. But would more fraud? Who would that change affect, and can you see it before you make it?

 

When the workflow completes, you get three things:

A risk score. Higher means riskier. Here, 25 for the everyday account and 40 for the credit card.
A risk level: low, medium or high. Here, low and medium.
An outcome: pass, review or fail. The everyday account passes. The credit card goes to your team to review.
You can use our risk result as it is, combine it with your own model, or ignore it and use only yours. We have customers doing all three.

 

Green: low risk, pass.
Amber: medium, your team reviews it.
Red: high, fail.
 

 

5. Risk
Risk is what drives all of this, so it's worth a minute.

 

At every step, we learn something about the customer: a blocklist match, a brand-new phone number, a driver's licence from a sanctioned country.

In your risk policy, you decide how much each of those counts. Some things you might score so heavily that they fail the customer straight away, whatever else happened.

 

And you decide how much your own risk attributes count, like the product, the loan amount or the source of funds.

That's what moved our credit card customer from low to medium before a single check ran. A customer applying for a large loan might start even higher, so there's less room for anything else to go wrong.

 

🏦 Banks only (Australia): This matters more than it used to. The method for KYC is far less prescribed now, so how you assess risk is becoming something you can compete on, not just a compliance box.

 

 

6. Close and bridge
Every customer goes through exactly these steps, every time, so you can always show an auditor why someone was onboarded.

 

And when a new threat appears, like a wave of deepfakes or a data source that stops performing, you can switch the provider behind any step, right here in the workflow. Move face match to a different vendor, or add another identity source. Your API call doesn't change, so there's no code, no release and no development work.

 

And because every check, every decision and every override runs through the same workflow, and lands in the same audit log, FrankieOne sees more than what happened to one customer. It sees how onboarding is performing across all of them.

That's where FrankieOne is heading next: using that picture to answer the three questions every customer asks us once they're live.

 

1. Is my onboarding getting the balance right?

Easy for good customers, hard on fraud. Right now, it's balanced.

 

2. Will I know when it stops working?

Because the answer changes. The right workflow yesterday might not be the right workflow today.

Here, fraudsters have started using deepfake selfies, injection attacks, and they're getting past the liveness check. FrankieOne will alert you: fraud has found a way through, and here's where.

 

3. Will I know the change will work, and can I make it quickly?

FrankieOne will propose a fix: switch this check to an alternate biometric vendor, with stronger deepfake detection. But before you change anything, you want to know it'll work.

And you'll be able to simulate it. See who it affects before it goes live, and get back in balance, with no project needed.

 

We'll come back to these at the end.

First, let's look at a customer who's been through it.

