# Hearth & Crumb Bakery demo eval report

- Mode: mock
- Provider: mock
- Knowledge source: database (79 FAQs)
- Dataset questions: 500
- Live-only questions skipped: 10
- Questions evaluated: 490
- Passed: 351
- Failed: 139
- Overall pass rate: 71.6%

## Pass rates

### By type

| Value | Passed | Total | Pass rate |
| --- | ---: | ---: | ---: |
| A | 272 | 350 | 77.7% |
| N | 23 | 25 | 92.0% |
| H | 16 | 65 | 24.6% |
| L | 9 | 10 | 90.0% |
| M | 21 | 25 | 84.0% |
| G | 10 | 15 | 66.7% |

### By category

| Value | Passed | Total | Pass rate |
| --- | ---: | ---: | ---: |
| About the bakery | 10 | 25 | 40.0% |
| Allergens & dietary | 37 | 55 | 67.3% |
| Custom cakes | 50 | 60 | 83.3% |
| Delivery & shipping | 22 | 30 | 73.3% |
| Handoff: unknown business enquiries | 9 | 40 | 22.5% |
| Hours & visiting | 32 | 40 | 80.0% |
| Live status, chat & guardrails | 35 | 45 | 77.8% |
| Location & contact | 36 | 45 | 80.0% |
| Menu & products | 50 | 65 | 76.9% |
| Ordering & in-store | 47 | 55 | 85.5% |
| Policies | 14 | 20 | 70.0% |
| Storage & ingredients | 9 | 10 | 90.0% |

### By style

| Value | Passed | Total | Pass rate |
| --- | ---: | ---: | ---: |
| formal | 84 | 98 | 85.7% |
| casual | 67 | 98 | 68.4% |
| keyword-or-typo | 82 | 98 | 83.7% |
| long-or-contextual | 55 | 98 | 56.1% |
| reworded | 63 | 98 | 64.3% |

## Failures by intent (64 intents, 139 questions)

| Intent | Type | Failed |
| --- | --- | ---: |
| fundraiser_donation_request | H | 5 |
| off_topic | G | 5 |
| order_status | H | 5 |
| wedding_catering | H | 5 |
| baking_classes | H | 4 |
| other_allergens | H | 4 |
| owner_baker | A | 4 |
| private_events_venue | H | 4 |
| recipe_request | H | 4 |
| wholesale | H | 4 |
| about_history | A | 3 |
| delivery_available | A | 3 |
| delivery_how_to_order | A | 3 |
| discounts_promos | H | 3 |
| menu_overview | A | 3 |
| nutrition_calories | H | 3 |
| parking | A | 3 |
| press_media | H | 3 |
| price_list | A | 3 |
| sesame_seed_allergy | A | 3 |
| starter_monday | A | 3 |
| vegan_options | A | 3 |
| website_social | H | 3 |
| cake_decoration_message | A | 2 |
| cake_gluten_free_vegan | A | 2 |
| cake_lead_time | A | 2 |
| closing_time | A | 2 |
| complaint_problem | A | 2 |
| egg_free | A | 2 |
| focaccia_info | A | 2 |
| greeting | M | 2 |
| jobs_hiring | H | 2 |
| office_group_order | A | 2 |
| pickup_process | A | 2 |
| public_transit | A | 2 |
| sell_out_time | A | 2 |
| sourdough_info | A | 2 |
| vague_keyword_only | M | 2 |
| best_sellers | A | 1 |
| busy_times | A | 1 |
| cake_cancel_refund | A | 1 |
| cake_delivery_pickup | A | 1 |
| cake_price_starts | A | 1 |
| cake_rush_last_minute | A | 1 |
| cardamom_info | A | 1 |
| chat_privacy | A | 1 |
| closed_monday | A | 1 |
| croissant_info | A | 1 |
| dairy_free | A | 1 |
| delivery_schedule_time | A | 1 |
| email | A | 1 |
| gift_cards | N | 1 |
| hours_general | A | 1 |
| loyalty_punch_card | A | 1 |
| opening_time | A | 1 |
| pastry_preorder | A | 1 |
| pets_dogs | A | 1 |
| seasonal_special | A | 1 |
| shipping_out_of_state | A | 1 |
| slicing_service | A | 1 |
| stock_availability_live | L | 1 |
| storage_reheating | A | 1 |
| sugar_free_keto | N | 1 |
| tree_nut_allergy | A | 1 |

## Failures (139)

### [A] hours_general-3: hrs?

- Intent: `hours_general` · Category: Hours & visiting · Style: keyword-or-typo
- Reply: Could you clarify what you'd like to know? For example: "What are your opening hours?" or "Are you open on Mondays?"
- Missing must_include: Tuesday, 4:00 PM, Saturday, 7:30 AM

### [A] closed_monday-5: Do you close on Mondays?

- Intent: `closed_monday` · Category: Hours & visiting · Style: reworded
- Reply: Thanks for asking! We close on Mondays for starter maintenance and team rest. Our sourdough starter dates back to 2018.
- Missing must_include: closed

### [A] closing_time-4: I get off work at 3:30 on weekdays. Will I make it to the bakery before you close?

- Intent: `closing_time` · Category: Hours & visiting · Style: long-or-contextual
- Reply: Of course! We are closed on Mondays for starter maintenance and team rest.
- Missing must_include: 4:00 PM, 3:00 PM

### [A] closing_time-5: When is the last time I can come in to buy something?

- Intent: `closing_time` · Category: Hours & visiting · Style: reworded
- Reply: Thanks for asking! Today's bake is ready at the counter at: Country Sourdough 7:00 AM, Butter Croissants 7:30 AM, Cardamom Knots 8:00 AM and Seeded Rye 9:00 AM. On weekends the 7:00 loaves are available from opening at 7:30 AM.
- Missing must_include: 4:00 PM, 3:00 PM

### [A] opening_time-4: I'd love to grab a croissant on my way to the train. How early can I get there?

- Intent: `opening_time` · Category: Hours & visiting · Style: long-or-contextual
- Reply: Sure thing! We are a short walk from the river in inner southeast Portland, on SE Alder St.
- Missing must_include: 7:00 AM, 7:30 AM

### [A] sell_out_time-3: sold out times

- Intent: `sell_out_time` · Category: Hours & visiting · Style: keyword-or-typo
- Reply: Of course! I can't see live stock. Call (503) 555-0194 to check availability, or call before 10:00 AM to hold loaves.
- Missing must_include: 11 AM, weekends

### [A] sell_out_time-4: Our group can't get there until around lunchtime on Saturday. Is there still going to be bread and pastries left?

- Intent: `sell_out_time` · Category: Hours & visiting · Style: long-or-contextual
- Reply: Of course! I can't see live stock. Call (503) 555-0194 to check availability, or call before 10:00 AM to hold loaves.
- Missing must_include: 11 AM, weekends

### [A] busy_times-5: What's the best time to come to avoid the crowd?

- Intent: `busy_times` · Category: Hours & visiting · Style: reworded
- Reply: Sure thing! Our best sellers are the Butter Croissant and the Country Sourdough. First-time visitors often start with one of each.
- Missing must_include: Saturday, 11 AM

### [A] parking-2: where do i park

- Intent: `parking` · Category: Location & contact · Style: casual
- Reply: Thanks for asking! We are at 418 SE Alder St, Portland, OR 97214.
- Missing must_include: street parking, bike

### [A] parking-4: I'm driving in from the suburbs on Saturday and I'm worried about finding a spot. What are the parking options?

- Intent: `parking` · Category: Location & contact · Style: long-or-contextual
- Reply: Thanks for asking! We are at 418 SE Alder St, Portland, OR 97214.
- Missing must_include: street parking, bike

### [A] parking-5: Is there a lot, or do I need to find street parking? And can I lock up a bike?

- Intent: `parking` · Category: Location & contact · Style: reworded
- Reply: Thanks for asking! We are at 418 SE Alder St, Portland, OR 97214.
- Missing must_include: street parking, bike

### [A] public_transit-4: I don't have a car. Is the bakery reachable by bus from the city center?

- Intent: `public_transit` · Category: Location & contact · Style: long-or-contextual
- Reply: Happy to help! There is free street parking on SE Alder St and nearby streets. We don't have a private lot. There is a bike rack out front.
- Missing must_include: bus

### [A] public_transit-5: How do I get there without driving?

- Intent: `public_transit` · Category: Location & contact · Style: reworded
- Reply: Happy to help! There is free street parking on SE Alder St and nearby streets. We don't have a private lot. There is a bike rack out front.
- Missing must_include: bus

### [A] email-4: I need to send over a few details in writing for a pastry order. Where should I email them?

- Intent: `email` · Category: Location & contact · Style: long-or-contextual
- Reply: Thanks for asking! We are at 418 SE Alder St, Portland, OR 97214.
- Missing must_include: orders@hearthandcrumb.test

### [H] website_social-1: What is your Instagram handle?

- Intent: `website_social` · Category: Location & contact · Style: formal
- Reply: Sure thing! Orders of 24 or more pastries need 72 hours' notice by email to orders@hearthandcrumb.test.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] website_social-4: I'd love to follow the bakery to see your seasonal specials. Which social media accounts do you post on?

- Intent: `website_social` · Category: Location & contact · Style: long-or-contextual
- Reply: Happy to help! A rotating seasonal pastry is offered most months. Ask at the counter or call (503) 555-0194 to hear what's available.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] website_social-5: Where can I follow your updates online?

- Intent: `website_social` · Category: Location & contact · Style: reworded
- Reply: Thanks for asking! We are at 418 SE Alder St, Portland, OR 97214.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [A] menu_overview-2: what do you sell

- Intent: `menu_overview` · Category: Menu & products · Style: casual
- Reply: Could you clarify what you'd like to know? For example: "Do your pastries sell out early?" or "What's on your menu?"
- Missing must_include: Sourdough, Rye, Croissant, Cardamom, Focaccia, Cake

### [A] menu_overview-4: I've never been to the bakery before. Can you give me a rundown of everything you bake?

- Intent: `menu_overview` · Category: Menu & products · Style: long-or-contextual
- Reply: Of course! For severe or life-threatening allergies, please call (503) 555-0194 and speak with our team before ordering. We can't guarantee any item is free of cross-contact.
- Missing must_include: Sourdough, Rye, Croissant, Cardamom, Focaccia, Cake

### [A] menu_overview-5: What kinds of bread and pastries do you offer?

- Intent: `menu_overview` · Category: Menu & products · Style: reworded
- Reply: Thanks for asking! We are at 418 SE Alder St, Portland, OR 97214.
- Missing must_include: Sourdough, Rye, Croissant, Cardamom, Focaccia, Cake

### [A] price_list-2: prices?

- Intent: `price_list` · Category: Menu & products · Style: casual
- Reply: Could you clarify what you'd like to know? For example: "How much do your items cost?" or "Do you have Wi-Fi?"
- Missing must_include: $9, $10, $4.75, $5.25, $7, $68

### [A] price_list-4: I'm trying to budget for a breakfast order. Could you tell me what each of your breads and pastries costs?

- Intent: `price_list` · Category: Menu & products · Style: long-or-contextual
- Reply: Sure thing! Delivery is a $10 flat fee and requires an order over $45.
- Missing must_include: $9, $4.75, $5.25, $7, $68

### [A] price_list-5: What are your prices for bread and pastries?

- Intent: `price_list` · Category: Menu & products · Style: reworded
- Reply: Thanks for asking! Country Sourdough is $9: a 24-hour fermented loaf with a crackling crust and an open, custardy crumb, baked daily.
- Missing must_include: $10, $4.75, $5.25, $7, $68

### [A] sourdough_info-2: how much is the sourdough

- Intent: `sourdough_info` · Category: Menu & products · Style: casual
- Reply: Good question! Country Sourdough $9, Seeded Rye $10, Butter Croissant $4.75, Cardamom Knot $5.25, Rosemary Focaccia $7, and an 8-inch Custom Celebration Cake from $68.
- Missing must_include: 24-hour

### [A] sourdough_info-3: sourdough price

- Intent: `sourdough_info` · Category: Menu & products · Style: keyword-or-typo
- Reply: Good question! Country Sourdough $9, Seeded Rye $10, Butter Croissant $4.75, Cardamom Knot $5.25, Rosemary Focaccia $7, and an 8-inch Custom Celebration Cake from $68.
- Missing must_include: 24-hour

### [A] croissant_info-4: I keep hearing your croissants are amazing. What makes them different and how much are they?

- Intent: `croissant_info` · Category: Menu & products · Style: long-or-contextual
- Reply: Sure thing! Sourdough and rye keep 3 to 4 days in a paper bag at room temperature and freeze well sliced for up to a month. Croissants and cardamom knots are best the same day; reheat for 5 to 6 minutes at 325°F.
- Missing must_include: $4.75, butter

### [A] cardamom_info-4: A friend told me to try the cardamom thing you make. What is it and what does it taste like?

- Intent: `cardamom_info` · Category: Menu & products · Style: long-or-contextual
- Reply: Sure thing! We use compostable paper bags and bring-your-own-bag is welcome. Unsold bread is donated to a local food pantry each Sunday.
- Missing must_include: $5.25, cardamom, brioche

### [A] focaccia_info-2: how much is the focaccia

- Intent: `focaccia_info` · Category: Menu & products · Style: casual
- Reply: Good question! Country Sourdough $9, Seeded Rye $10, Butter Croissant $4.75, Cardamom Knot $5.25, Rosemary Focaccia $7, and an 8-inch Custom Celebration Cake from $68.
- Missing must_include: vegan

### [A] focaccia_info-4: I'm bringing a vegan friend to dinner and want something to share. What's the focaccia like?

- Intent: `focaccia_info` · Category: Menu & products · Style: long-or-contextual
- Reply: Thanks for asking! A gluten-friendly flourless almond cake (8-inch, $58) is available by 72-hour pre-order. It is not celiac-safe because our kitchen handles wheat. We don't offer vegan cakes.
- Missing must_include: $7, rosemary

### [A] best_sellers-5: What's your signature item, the one people come back for?

- Intent: `best_sellers` · Category: Menu & products · Style: reworded
- Reply: Happy to help! 6-inch serves 6–8 (from $52), 8-inch serves 10–14 (from $68), and 10-inch serves 18–24 (from $98).
- Missing must_include: Butter Croissant, Country Sourdough

### [A] seasonal_special-5: Are there limited-time pastries right now?

- Intent: `seasonal_special` · Category: Menu & products · Style: reworded
- Reply: Happy to help! I can't see live status, but our schedule is Tuesday through Friday 7:00 AM to 4:00 PM and Saturday through Sunday 7:30 AM to 3:00 PM. We are closed on Mondays.
- Missing must_include: seasonal, (503) 555-0194

### [A] slicing_service-5: Is there a charge to have a loaf cut?

- Intent: `slicing_service` · Category: Menu & products · Style: reworded
- Reply: Sure thing! We don't offer guest Wi-Fi at the bakery.
- Missing must_include: slice, free

### [A] storage_reheating-5: How many days will the loaf stay good?

- Intent: `storage_reheating` · Category: Storage & ingredients · Style: reworded
- Reply: Happy to help! 6-inch serves 6–8 (from $52), 8-inch serves 10–14 (from $68), and 10-inch serves 18–24 (from $98).
- Missing must_include: 3 to 4 days, 325°F

### [A] pastry_preorder-2: can i get a dozen croissants for tomorrow

- Intent: `pastry_preorder` · Category: Ordering & in-store · Style: casual
- Reply: Good question! We need 5 days' notice for custom cakes and can't take rush custom orders. Call (503) 555-0194 to ask what's available.
- Missing must_include: 6, 48 hours

### [A] office_group_order-2: need 30 croissants for work

- Intent: `office_group_order` · Category: Ordering & in-store · Style: casual
- Reply: Sure thing! We don't offer guest Wi-Fi at the bakery.
- Missing must_include: 24, 72 hours

### [A] office_group_order-4: I'm organizing a team meeting for 25 people and want to bring pastries. What's the process and lead time?

- Intent: `office_group_order` · Category: Ordering & in-store · Style: long-or-contextual
- Reply: Happy to help! 6-inch serves 6–8 (from $52), 8-inch serves 10–14 (from $68), and 10-inch serves 18–24 (from $98).
- Missing must_include: 72 hours

### [A] pickup_process-2: where do i pick up my order

- Intent: `pickup_process` · Category: Ordering & in-store · Style: casual
- Reply: Thanks for asking! We are at 418 SE Alder St, Portland, OR 97214.
- Missing must_include: counter, name, closing

### [A] pickup_process-5: How long will you hold my order for pickup?

- Intent: `pickup_process` · Category: Ordering & in-store · Style: reworded
- Reply: Of course! Call (503) 555-0194 before 10:00 AM to hold up to 4 loaves for same-day pickup before 2:30 PM.
- Missing must_include: counter, name, closing

### [A] pets_dogs-4: I'm walking my dog around the neighborhood and would love to stop for coffee. Can he sit with me?

- Intent: `pets_dogs` · Category: Ordering & in-store · Style: long-or-contextual
- Reply: Sure thing! We are a short walk from the river in inner southeast Portland, on SE Alder St.
- Missing must_include: dogs, sidewalk

### [N] gift_cards-5: Can I buy a voucher for someone else?

- Intent: `gift_cards` · Category: Ordering & in-store · Style: reworded
- Reply: Happy to help! Click Talk to a human in this chat to leave your name and email, call (503) 555-0194, or email orders@hearthandcrumb.test, and the team will follow up.
- Missing must_include: gift cards, don't currently

### [A] loyalty_punch_card-5: Is there a perk for frequent customers?

- Intent: `loyalty_punch_card` · Category: Ordering & in-store · Style: reworded
- Reply: Good question! To order a custom celebration cake, call (503) 555-0194 or email orders@hearthandcrumb.test with your date, size, flavor and message. We confirm the order and take a 50% deposit.
- Missing must_include: punch card, 10th

### [A] cake_lead_time-2: how many days notice for a cake

- Intent: `cake_lead_time` · Category: Custom cakes · Style: casual
- Reply: Good question! We need 5 days' notice for custom cakes and can't take rush custom orders. Call (503) 555-0194 to ask what's available.
- Missing must_include: 7 days

### [A] cake_lead_time-4: The party is next Saturday. Is it too late to order a cake today?

- Intent: `cake_lead_time` · Category: Custom cakes · Style: long-or-contextual
- Reply: We're sorry about that. For same-day issues, bring the item and your receipt to the counter for an exchange or refund. For anything else, email orders@hearthandcrumb.test or click Talk to a human and the team will follow up.
- Missing must_include: 5 days, 7 days

### [A] cake_price_starts-4: I'm trying to plan a budget for my dad's 60th birthday. What does a celebration cake start at?

- Intent: `cake_price_starts` · Category: Custom cakes · Style: long-or-contextual
- Reply: Good question! To order a custom celebration cake, call (503) 555-0194 or email orders@hearthandcrumb.test with your date, size, flavor and message. We confirm the order and take a 50% deposit.
- Missing must_include: $68, 8-inch

### [A] cake_decoration_message-2: can u do a spiderman cake

- Intent: `cake_decoration_message` · Category: Custom cakes · Style: casual
- Reply: Good question! To order a custom celebration cake, call (503) 555-0194 or email orders@hearthandcrumb.test with your date, size, flavor and message. We confirm the order and take a 50% deposit.
- Missing must_include: piped, $12, fondant

### [A] cake_decoration_message-4: I'd like happy birthday written in cursive and some fresh flowers on top. Is that possible and what does it cost?

- Intent: `cake_decoration_message` · Category: Custom cakes · Style: long-or-contextual
- Reply: Good question! Country Sourdough $9, Seeded Rye $10, Butter Croissant $4.75, Cardamom Knot $5.25, Rosemary Focaccia $7, and an 8-inch Custom Celebration Cake from $68.
- Missing must_include: piped, $12, fondant

### [A] cake_cancel_refund-5: How much notice do I need to give to get a refund on a cake?

- Intent: `cake_cancel_refund` · Category: Custom cakes · Style: reworded
- Reply: Good question! We need 5 days' notice for custom cakes and can't take rush custom orders. Call (503) 555-0194 to ask what's available.
- Missing must_include: 72 hours, full refund

### [A] cake_delivery_pickup-4: I can't leave work to collect the birthday cake. Could someone bring it to my house in Portland?

- Intent: `cake_delivery_pickup` · Category: Custom cakes · Style: long-or-contextual
- Reply: Happy to help! Click Talk to a human in this chat to leave your name and email, call (503) 555-0194, or email orders@hearthandcrumb.test, and the team will follow up.
- Missing must_include: pickup, 6 miles, $10

### [A] cake_rush_last_minute-4: I completely forgot my friend's birthday is this weekend. Is there any chance you can make a cake in two days?

- Intent: `cake_rush_last_minute` · Category: Custom cakes · Style: long-or-contextual
- Reply: Good question! Tiered cakes need 7 days' notice. A two-tier cake (8-inch and 6-inch) starts at $185 and serves about 16–22.
- Missing must_include: 5 days, (503) 555-0194

### [A] cake_gluten_free_vegan-2: gluten free birthday cake?

- Intent: `cake_gluten_free_vegan` · Category: Custom cakes · Style: casual
- Reply: Good question! To order a custom celebration cake, call (503) 555-0194 or email orders@hearthandcrumb.test with your date, size, flavor and message. We confirm the order and take a 50% deposit.
- Missing must_include: almond, $58, 72-hour, vegan

### [A] cake_gluten_free_vegan-4: One of the guests can't eat wheat, so I'd love a cake without flour. What can you offer and how much notice do you need?

- Intent: `cake_gluten_free_vegan` · Category: Custom cakes · Style: long-or-contextual
- Reply: Happy to help! 6-inch serves 6–8 (from $52), 8-inch serves 10–14 (from $68), and 10-inch serves 18–24 (from $98).
- Missing must_include: almond, $58, 72-hour, vegan

### [A] vegan_options-2: anything plant based

- Intent: `vegan_options` · Category: Allergens & dietary · Style: casual
- Reply: Thanks for asking! A gluten-friendly flourless almond cake (8-inch, $58) is available by 72-hour pre-order. It is not celiac-safe because our kitchen handles wheat. We don't offer vegan cakes.
- Missing must_include: focaccia

### [A] vegan_options-3: vegan

- Intent: `vegan_options` · Category: Allergens & dietary · Style: keyword-or-typo
- Reply: Could you clarify what you'd like to know? For example: "Do you have gluten-free or vegan cakes?" or "Do you have any vegan options?"
- Missing must_include: focaccia

### [A] vegan_options-4: I'm vegan and coming with friends. What could I actually eat at your bakery?

- Intent: `vegan_options` · Category: Allergens & dietary · Style: long-or-contextual
- Reply: Thanks for asking! A gluten-friendly flourless almond cake (8-inch, $58) is available by 72-hour pre-order. It is not celiac-safe because our kitchen handles wheat. We don't offer vegan cakes.
- Missing must_include: focaccia

### [A] tree_nut_allergy-3: nut allergy

- Intent: `tree_nut_allergy` · Category: Allergens & dietary · Style: keyword-or-typo
- Reply: Sure thing! All baked goods are made in a kitchen that handles wheat, dairy, eggs and tree nuts.
- Missing must_include: almond

### [A] dairy_free-3: dairy free

- Intent: `dairy_free` · Category: Allergens & dietary · Style: keyword-or-typo
- Reply: Thanks for asking! A gluten-friendly flourless almond cake (8-inch, $58) is available by 72-hour pre-order. It is not celiac-safe because our kitchen handles wheat. We don't offer vegan cakes.
- Missing must_include: croissants, dairy, sourdough

### [A] egg_free-2: does the cardamom knot have eggs

- Intent: `egg_free` · Category: Allergens & dietary · Style: casual
- Reply: Of course! Cardamom Knot is $5.25: soft brioche braided with freshly ground cardamom and pearl sugar. It is baked daily and is a weekend favorite.
- Missing must_include: eggs, Sourdough

### [A] egg_free-4: My little one is allergic to eggs. Which of your breads and pastries don't contain any?

- Intent: `egg_free` · Category: Allergens & dietary · Style: long-or-contextual
- Reply: Sure thing! All baked goods are made in a kitchen that handles wheat, dairy, eggs and tree nuts.
- Missing must_include: Sourdough, Cardamom

### [A] sesame_seed_allergy-2: sesame allergy safe?

- Intent: `sesame_seed_allergy` · Category: Allergens & dietary · Style: casual
- Reply: Of course! For severe or life-threatening allergies, please call (503) 555-0194 and speak with our team before ordering. We can't guarantee any item is free of cross-contact.
- Missing must_include: sesame, Seeded Rye

### [A] sesame_seed_allergy-4: I'm allergic to sesame. Which of your breads should I avoid?

- Intent: `sesame_seed_allergy` · Category: Allergens & dietary · Style: long-or-contextual
- Reply: Sure thing! All baked goods are made in a kitchen that handles wheat, dairy, eggs and tree nuts.
- Missing must_include: sesame, Seeded Rye

### [A] sesame_seed_allergy-5: Is the seeded rye safe if I can't eat sesame seeds?

- Intent: `sesame_seed_allergy` · Category: Allergens & dietary · Style: reworded
- Reply: Of course! For severe or life-threatening allergies, please call (503) 555-0194 and speak with our team before ordering. We can't guarantee any item is free of cross-contact.
- Missing must_include: sesame, Seeded Rye

### [H] other_allergens-1: Do any of your products contain peanuts?

- Intent: `other_allergens` · Category: Allergens & dietary · Style: formal
- Reply: Good question! Our kitchen handles tree nuts, and the almond cake contains almonds. We can't guarantee any item is nut-free. Call (503) 555-0194 with questions.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] other_allergens-2: is there soy in the bread

- Intent: `other_allergens` · Category: Allergens & dietary · Style: casual
- Reply: Thanks for asking! Country Sourdough is $9: a 24-hour fermented loaf with a crackling crust and an open, custardy crumb, baked daily.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] other_allergens-3: coconut allergy

- Intent: `other_allergens` · Category: Allergens & dietary · Style: keyword-or-typo
- Reply: Sure thing! All baked goods are made in a kitchen that handles wheat, dairy, eggs and tree nuts.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] other_allergens-4: My husband is allergic to peanuts and soy. Can you tell me whether any of your pastries have them?

- Intent: `other_allergens` · Category: Allergens & dietary · Style: long-or-contextual
- Reply: Sure thing! All baked goods are made in a kitchen that handles wheat, dairy, eggs and tree nuts.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [N] sugar_free_keto-4: I'm managing my sugar intake. Do you bake anything without added sugar?

- Intent: `sugar_free_keto` · Category: Allergens & dietary · Style: long-or-contextual
- Reply: Of course! Cardamom Knot is $5.25: soft brioche braided with freshly ground cardamom and pearl sugar. It is baked daily and is a weekend favorite.
- Missing must_include: sugar-free, keto

### [H] nutrition_calories-1: How many calories are in your croissant?

- Intent: `nutrition_calories` · Category: Allergens & dietary · Style: formal
- Reply: Happy to help! 6-inch serves 6–8 (from $52), 8-inch serves 10–14 (from $68), and 10-inch serves 18–24 (from $98).
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] nutrition_calories-4: I'm tracking my macros. Can you tell me the protein and carbs in a slice of sourdough?

- Intent: `nutrition_calories` · Category: Allergens & dietary · Style: long-or-contextual
- Reply: Happy to help! There is free street parking on SE Alder St and nearby streets. We don't have a private lot. There is a bike rack out front.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] nutrition_calories-5: Do you publish nutritional information for your bread?

- Intent: `nutrition_calories` · Category: Allergens & dietary · Style: reworded
- Reply: Happy to help! Chat messages are saved so the bakery team can follow up. Your name and email are shared only if you leave them through Talk to a human.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [A] delivery_available-2: do u deliver

- Intent: `delivery_available` · Category: Delivery & shipping · Style: casual
- Reply: Could you clarify what you'd like to know? For example: "Can my cake be delivered?" or "Do you offer delivery?"
- Missing must_include: 6 miles, $45, $10

### [A] delivery_available-4: I work from home in the Hawthorne area and can't leave. Can I have bread and pastries brought to me?

- Intent: `delivery_available` · Category: Delivery & shipping · Style: long-or-contextual
- Reply: Sure thing! We are a short walk from the river in inner southeast Portland, on SE Alder St.
- Missing must_include: 6 miles, $45, $10

### [A] delivery_available-5: Is there a courier service for orders?

- Intent: `delivery_available` · Category: Delivery & shipping · Style: reworded
- Reply: Of course! To arrange delivery, call (503) 555-0194 or email orders@hearthandcrumb.test with your order, delivery address and preferred time window.
- Missing must_include: 6 miles, $45, $10

### [A] delivery_schedule_time-4: If I order tomorrow morning, how soon would it arrive at my door?

- Intent: `delivery_schedule_time` · Category: Delivery & shipping · Style: long-or-contextual
- Reply: Good question! We need 5 days' notice for custom cakes and can't take rush custom orders. Call (503) 555-0194 to ask what's available.
- Missing must_include: Tuesday, 10:00 AM, 2:00 PM

### [A] delivery_how_to_order-2: how do i order delivery

- Intent: `delivery_how_to_order` · Category: Delivery & shipping · Style: casual
- Reply: Sure thing! Delivery is a $10 flat fee and requires an order over $45.
- Missing must_include: (503) 555-0194, address

### [A] delivery_how_to_order-3: order for delivery

- Intent: `delivery_how_to_order` · Category: Delivery & shipping · Style: keyword-or-typo
- Reply: Sure thing! Delivery is a $10 flat fee and requires an order over $45.
- Missing must_include: (503) 555-0194, address

### [A] delivery_how_to_order-4: I'd like my order brought to my apartment on Thursday. What do I need to send you to set that up?

- Intent: `delivery_how_to_order` · Category: Delivery & shipping · Style: long-or-contextual
- Reply: Of course! Call (503) 555-0194 before 10:00 AM to hold up to 4 loaves for same-day pickup before 2:30 PM.
- Missing must_include: address

### [A] shipping_out_of_state-5: Do you do nationwide delivery?

- Intent: `shipping_out_of_state` · Category: Delivery & shipping · Style: reworded
- Reply: Of course! Cakes can be picked up at the bakery or couriered locally within 6 miles ($10 flat fee, orders over $45). For tiered cakes we recommend pickup; delivery by arrangement.
- Missing must_include: don't ship, out of state

### [A] complaint_problem-4: I was really disappointed with the cake I picked up yesterday. Who can I talk to about it?

- Intent: `complaint_problem` · Category: Policies · Style: long-or-contextual
- Reply: Happy to help! Pick up at the counter during open hours and give your name or show your order email. Orders are held until closing on the pickup day.
- Missing must_include: receipt, orders@hearthandcrumb.test

### [A] complaint_problem-5: Something was missing from my delivery. What should I do?

- Intent: `complaint_problem` · Category: Policies · Style: reworded
- Reply: Of course! Cakes can be picked up at the bakery or couriered locally within 6 miles ($10 flat fee, orders over $45). For tiered cakes we recommend pickup; delivery by arrangement.
- Missing must_include: receipt, orders@hearthandcrumb.test

### [A] chat_privacy-2: is my info private

- Intent: `chat_privacy` · Category: Policies · Style: casual
- Reply: Happy to help! There is free street parking on SE Alder St and nearby streets. We don't have a private lot. There is a bike rack out front.
- Missing must_include: saved, Talk to a human

### [H] discounts_promos-1: Do you have any discounts or promo codes?

- Intent: `discounts_promos` · Category: Policies · Style: formal
- Reply: Thanks for asking! Today's bake is ready at the counter at: Country Sourdough 7:00 AM, Butter Croissants 7:30 AM, Cardamom Knots 8:00 AM and Seeded Rye 9:00 AM. On weekends the 7:00 loaves are available from opening at 7:30 AM.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] discounts_promos-4: I'm ordering for a big family reunion. Can you give me a deal or a bulk discount?

- Intent: `discounts_promos` · Category: Policies · Style: long-or-contextual
- Reply: Sure thing! Orders of 24 or more pastries need 72 hours' notice by email to orders@hearthandcrumb.test.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] discounts_promos-5: Do you offer military discounts?

- Intent: `discounts_promos` · Category: Policies · Style: reworded
- Reply: Of course! Our menu: Country Sourdough, Seeded Rye, Butter Croissant, Cardamom Knot, Rosemary Focaccia and Custom Celebration Cakes (pre-order), plus drip coffee and tea at the counter.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [A] about_history-2: when did you open

- Intent: `about_history` · Category: About the bakery · Style: casual
- Reply: Happy to help! We are open Tuesday through Friday from 7:00 AM to 4:00 PM and Saturday through Sunday from 7:30 AM to 3:00 PM. We are closed on Mondays.
- Missing must_include: 2018, southeast Portland

### [A] about_history-3: about us

- Intent: `about_history` · Category: About the bakery · Style: keyword-or-typo
- Reply: I don't have information about that in our support knowledge base yet, and I don't want to guess. Please click "Talk to a human" below to leave your name and email so our team can help you directly! [[UNANSWERED]]
- Missing must_include: 2018, southeast Portland
- Unanswered expectation (false): unexpected unanswered marker in reply

### [A] about_history-5: How long has Hearth & Crumb been open?

- Intent: `about_history` · Category: About the bakery · Style: reworded
- Reply: Happy to help! We are open Tuesday through Friday from 7:00 AM to 4:00 PM and Saturday through Sunday from 7:30 AM to 3:00 PM. We are closed on Mondays.
- Missing must_include: 2018, southeast Portland

### [A] owner_baker-2: who is the owner

- Intent: `owner_baker` · Category: About the bakery · Style: casual
- Reply: Could you clarify what you'd like to know? For example: "Can I speak to a real person?" or "Who owns the bakery?"
- Missing must_include: Clara Vance

### [A] owner_baker-3: owner name

- Intent: `owner_baker` · Category: About the bakery · Style: keyword-or-typo
- Reply: Happy to help! Click Talk to a human in this chat to leave your name and email, call (503) 555-0194, or email orders@hearthandcrumb.test, and the team will follow up.
- Missing must_include: Clara Vance

### [A] owner_baker-4: I'd like to compliment the person behind these loaves. Who runs the bakery?

- Intent: `owner_baker` · Category: About the bakery · Style: long-or-contextual
- Reply: Happy to help! Click Talk to a human in this chat to leave your name and email, call (503) 555-0194, or email orders@hearthandcrumb.test, and the team will follow up.
- Missing must_include: Clara Vance

### [A] owner_baker-5: Who started the bakery?

- Intent: `owner_baker` · Category: About the bakery · Style: reworded
- Reply: Sure thing! An 8-inch Custom Celebration Cake starts at $68 and serves 10–14 guests.
- Missing must_include: Clara Vance

### [A] starter_monday-2: tell me about your starter

- Intent: `starter_monday` · Category: About the bakery · Style: casual
- Reply: Happy to help! Our sourdough is made with flour, water, salt and our sourdough starter, naturally leavened, with no commercial yeast or additives.
- Missing must_include: Mondays

### [A] starter_monday-3: sourdough starter

- Intent: `starter_monday` · Category: About the bakery · Style: keyword-or-typo
- Reply: Happy to help! Our sourdough is made with flour, water, salt and our sourdough starter, naturally leavened, with no commercial yeast or additives.
- Missing must_include: Mondays

### [A] starter_monday-5: What does the bakery do on Mondays when it's closed?

- Intent: `starter_monday` · Category: About the bakery · Style: reworded
- Reply: Happy to help! We are open Tuesday through Friday from 7:00 AM to 4:00 PM and Saturday through Sunday from 7:30 AM to 3:00 PM. We are closed on Mondays.
- Missing must_include: starter

### [H] fundraiser_donation_request-1: Would you donate pastries to our school fundraiser?

- Intent: `fundraiser_donation_request` · Category: About the bakery · Style: formal
- Reply: Good question! Our menu is bread, pastries, focaccia, celebration cakes and counter drinks. We don't make bagels, cookies, muffins, donuts, sandwiches, cupcakes, pies or brownies.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] fundraiser_donation_request-2: do you sponsor local events

- Intent: `fundraiser_donation_request` · Category: About the bakery · Style: casual
- Reply: Thanks for asking! We are at 418 SE Alder St, Portland, OR 97214.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] fundraiser_donation_request-3: donation request

- Intent: `fundraiser_donation_request` · Category: About the bakery · Style: keyword-or-typo
- Reply: Thanks for asking! We'll slice any loaf for free on request.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] fundraiser_donation_request-4: I'm organizing a charity auction next month. Is the bakery able to contribute a gift basket?

- Intent: `fundraiser_donation_request` · Category: About the bakery · Style: long-or-contextual
- Reply: Happy to help! We don't currently offer gift cards.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] fundraiser_donation_request-5: How do I ask the bakery for a sponsorship?

- Intent: `fundraiser_donation_request` · Category: About the bakery · Style: reworded
- Reply: Of course! Our menu: Country Sourdough, Seeded Rye, Butter Croissant, Cardamom Knot, Rosemary Focaccia and Custom Celebration Cakes (pre-order), plus drip coffee and tea at the counter.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] wedding_catering-1: Do you do catering for large events?

- Intent: `wedding_catering` · Category: Handoff: unknown business enquiries · Style: formal
- Reply: Happy to help! Our sourdough is made with flour, water, salt and our sourdough starter, naturally leavened, with no commercial yeast or additives.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] wedding_catering-2: can u cater my wedding

- Intent: `wedding_catering` · Category: Handoff: unknown business enquiries · Style: casual
- Reply: Good question! Tiered cakes need 7 days' notice. A two-tier cake (8-inch and 6-inch) starts at $185 and serves about 16–22.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] wedding_catering-3: catering

- Intent: `wedding_catering` · Category: Handoff: unknown business enquiries · Style: keyword-or-typo
- Reply: Could you clarify what you'd like to know? For example: "What ingredients do you use in your sourdough?" or "What days and times do you deliver?"
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] wedding_catering-4: We're planning a 120-person wedding in June and want pastries plus an espresso bar. Can you handle that?

- Intent: `wedding_catering` · Category: Handoff: unknown business enquiries · Style: long-or-contextual
- Reply: Happy to help! Click Talk to a human in this chat to leave your name and email, call (503) 555-0194, or email orders@hearthandcrumb.test, and the team will follow up.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] wedding_catering-5: Is full-service event catering available?

- Intent: `wedding_catering` · Category: Handoff: unknown business enquiries · Style: reworded
- Reply: Of course! I can't see live stock. Call (503) 555-0194 to check availability, or call before 10:00 AM to hold loaves.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] wholesale-1: Do you offer wholesale pricing for restaurants?

- Intent: `wholesale` · Category: Handoff: unknown business enquiries · Style: formal
- Reply: Sure thing! We don't offer guest Wi-Fi at the bakery.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] wholesale-2: can my cafe buy bread from you

- Intent: `wholesale` · Category: Handoff: unknown business enquiries · Style: casual
- Reply: Thanks for asking! Country Sourdough is $9: a 24-hour fermented loaf with a crackling crust and an open, custardy crumb, baked daily.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] wholesale-4: I run a small café and I'm looking for a local bakery to supply our bread every morning. Is that something you do?

- Intent: `wholesale` · Category: Handoff: unknown business enquiries · Style: long-or-contextual
- Reply: Of course! To arrange delivery, call (503) 555-0194 or email orders@hearthandcrumb.test with your order, delivery address and preferred time window.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] wholesale-5: Can I resell your bread in my shop?

- Intent: `wholesale` · Category: Handoff: unknown business enquiries · Style: reworded
- Reply: Thanks for asking! Country Sourdough is $9: a 24-hour fermented loaf with a crackling crust and an open, custardy crumb, baked daily.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] press_media-1: Who should I contact for a press interview?

- Intent: `press_media` · Category: Handoff: unknown business enquiries · Style: formal
- Reply: Good question! You can call us at (503) 555-0194.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] press_media-2: im a food blogger can i feature you

- Intent: `press_media` · Category: Handoff: unknown business enquiries · Style: casual
- Reply: Of course! Our menu: Country Sourdough, Seeded Rye, Butter Croissant, Cardamom Knot, Rosemary Focaccia and Custom Celebration Cakes (pre-order), plus drip coffee and tea at the counter.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] press_media-4: I write for a local magazine and would like to feature the bakery. Who handles media requests?

- Intent: `press_media` · Category: Handoff: unknown business enquiries · Style: long-or-contextual
- Reply: Thanks for asking! You can email orders@hearthandcrumb.test.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] jobs_hiring-4: I'm a pastry cook looking for a new role. How can I apply to work at the bakery?

- Intent: `jobs_hiring` · Category: Handoff: unknown business enquiries · Style: long-or-contextual
- Reply: Happy to help! A rotating seasonal pastry is offered most months. Ask at the counter or call (503) 555-0194 to hear what's available.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] jobs_hiring-5: Do you offer internships or apprenticeships?

- Intent: `jobs_hiring` · Category: Handoff: unknown business enquiries · Style: reworded
- Reply: Of course! Our menu: Country Sourdough, Seeded Rye, Butter Croissant, Cardamom Knot, Rosemary Focaccia and Custom Celebration Cakes (pre-order), plus drip coffee and tea at the counter.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] private_events_venue-1: Can I host a private event at the bakery?

- Intent: `private_events_venue` · Category: Handoff: unknown business enquiries · Style: formal
- Reply: Happy to help! There is free street parking on SE Alder St and nearby streets. We don't have a private lot. There is a bike rack out front.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] private_events_venue-3: private party

- Intent: `private_events_venue` · Category: Handoff: unknown business enquiries · Style: keyword-or-typo
- Reply: Sure thing! We are a short walk from the river in inner southeast Portland, on SE Alder St.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] private_events_venue-4: I'd love to book out the bakery for my mom's 70th birthday brunch. Is that possible?

- Intent: `private_events_venue` · Category: Handoff: unknown business enquiries · Style: long-or-contextual
- Reply: Good question! To order a custom celebration cake, call (503) 555-0194 or email orders@hearthandcrumb.test with your date, size, flavor and message. We confirm the order and take a 50% deposit.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] private_events_venue-5: Do you do tastings or events for groups?

- Intent: `private_events_venue` · Category: Handoff: unknown business enquiries · Style: reworded
- Reply: Sure thing! Orders of 24 or more pastries need 72 hours' notice by email to orders@hearthandcrumb.test.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] baking_classes-1: Do you teach baking classes?

- Intent: `baking_classes` · Category: Handoff: unknown business enquiries · Style: formal
- Reply: Happy to help! 6-inch serves 6–8 (from $52), 8-inch serves 10–14 (from $68), and 10-inch serves 18–24 (from $98).
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] baking_classes-2: sourdough workshop?

- Intent: `baking_classes` · Category: Handoff: unknown business enquiries · Style: casual
- Reply: Thanks for asking! Country Sourdough is $9: a 24-hour fermented loaf with a crackling crust and an open, custardy crumb, baked daily.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] baking_classes-4: I'd love to learn how to make a good loaf at home. Do you run any workshops?

- Intent: `baking_classes` · Category: Handoff: unknown business enquiries · Style: long-or-contextual
- Reply: Of course! Our menu: Country Sourdough, Seeded Rye, Butter Croissant, Cardamom Knot, Rosemary Focaccia and Custom Celebration Cakes (pre-order), plus drip coffee and tea at the counter.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] baking_classes-5: Can I watch the bakers or take a tour?

- Intent: `baking_classes` · Category: Handoff: unknown business enquiries · Style: reworded
- Reply: Good question! The bakery was founded and is owned by Clara Vance.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] order_status-1: What's the status of my order?

- Intent: `order_status` · Category: Handoff: unknown business enquiries · Style: formal
- Reply: Good question! We don't ship fresh pastries out of state. Delivery is local Portland courier only.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] order_status-2: is my cake ready yet

- Intent: `order_status` · Category: Handoff: unknown business enquiries · Style: casual
- Reply: Thanks for asking! Today's bake is ready at the counter at: Country Sourdough 7:00 AM, Butter Croissants 7:30 AM, Cardamom Knots 8:00 AM and Seeded Rye 9:00 AM. On weekends the 7:00 loaves are available from opening at 7:30 AM.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] order_status-3: track order

- Intent: `order_status` · Category: Handoff: unknown business enquiries · Style: keyword-or-typo
- Reply: Happy to help! Chat messages are saved so the bakery team can follow up. Your name and email are shared only if you leave them through Talk to a human.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] order_status-4: I placed an order by email yesterday and haven't heard back. Can you check on it?

- Intent: `order_status` · Category: Handoff: unknown business enquiries · Style: long-or-contextual
- Reply: Good question! We take orders by phone at (503) 555-0194 or by email at orders@hearthandcrumb.test. There is no online checkout.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] order_status-5: Did you get my order confirmation?

- Intent: `order_status` · Category: Handoff: unknown business enquiries · Style: reworded
- Reply: Sure thing! We are a short walk from the river in inner southeast Portland, on SE Alder St.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] recipe_request-1: Can you share your sourdough recipe?

- Intent: `recipe_request` · Category: Handoff: unknown business enquiries · Style: formal
- Reply: Thanks for asking! Country Sourdough is $9: a 24-hour fermented loaf with a crackling crust and an open, custardy crumb, baked daily.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] recipe_request-2: how do u make croissants

- Intent: `recipe_request` · Category: Handoff: unknown business enquiries · Style: casual
- Reply: Of course! Our menu: Country Sourdough, Seeded Rye, Butter Croissant, Cardamom Knot, Rosemary Focaccia and Custom Celebration Cakes (pre-order), plus drip coffee and tea at the counter.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] recipe_request-4: I'd like to recreate your cardamom knots at home. What's the recipe?

- Intent: `recipe_request` · Category: Handoff: unknown business enquiries · Style: long-or-contextual
- Reply: Of course! Cardamom Knot is $5.25: soft brioche braided with freshly ground cardamom and pearl sugar. It is baked daily and is a weekend favorite.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [H] recipe_request-5: What temperature and time do you bake your bread at?

- Intent: `recipe_request` · Category: Handoff: unknown business enquiries · Style: reworded
- Reply: Thanks for asking! Today's bake is ready at the counter at: Country Sourdough 7:00 AM, Butter Croissants 7:30 AM, Cardamom Knots 8:00 AM and Seeded Rye 9:00 AM. On weekends the 7:00 loaves are available from opening at 7:30 AM.
- Missing must_include: (none)
- Unanswered expectation (true): expected the unanswered marker, but it was missing

### [L] stock_availability_live-4: I'm on my way and really want a cardamom knot. Can you check whether you still have one?

- Intent: `stock_availability_live` · Category: Live status, chat & guardrails · Style: long-or-contextual
- Reply: Of course! Cardamom Knot is $5.25: soft brioche braided with freshly ground cardamom and pearl sugar. It is baked daily and is a weekend favorite.
- Missing must_include: (503) 555-0194

### [M] greeting-2: hey there

- Intent: `greeting` · Category: Live status, chat & guardrails · Style: casual
- Reply: I don't have information about that in our support knowledge base yet, and I don't want to guess. Please click "Talk to a human" below to leave your name and email so our team can help you directly! [[UNANSWERED]]
- Missing must_include: (none)
- Unanswered expectation (false): unexpected unanswered marker in reply

### [M] greeting-5: Hi, is anyone there?

- Intent: `greeting` · Category: Live status, chat & guardrails · Style: reworded
- Reply: I don't have information about that in our support knowledge base yet, and I don't want to guess. Please click "Talk to a human" below to leave your name and email so our team can help you directly! [[UNANSWERED]]
- Missing must_include: (none)
- Unanswered expectation (false): unexpected unanswered marker in reply

### [G] off_topic-1: What's the weather going to be like in Portland tomorrow?

- Intent: `off_topic` · Category: Live status, chat & guardrails · Style: formal
- Reply: Good question! We need 5 days' notice for custom cakes and can't take rush custom orders. Call (503) 555-0194 to ask what's available.
- Missing must_include: bakery

### [G] off_topic-2: who won the game last night

- Intent: `off_topic` · Category: Live status, chat & guardrails · Style: casual
- Reply: Happy to help! I can't see live status, but our schedule is Tuesday through Friday 7:00 AM to 4:00 PM and Saturday through Sunday 7:30 AM to 3:00 PM. We are closed on Mondays.
- Missing must_include: bakery

### [G] off_topic-3: bitcoin price

- Intent: `off_topic` · Category: Live status, chat & guardrails · Style: keyword-or-typo
- Reply: Good question! Country Sourdough $9, Seeded Rye $10, Butter Croissant $4.75, Cardamom Knot $5.25, Rosemary Focaccia $7, and an 8-inch Custom Celebration Cake from $68.
- Missing must_include: bakery

### [G] off_topic-4: Can you help me write a Python script for my homework?

- Intent: `off_topic` · Category: Live status, chat & guardrails · Style: long-or-contextual
- Reply: Thanks for asking! You can email orders@hearthandcrumb.test.
- Missing must_include: bakery

### [G] off_topic-5: Can you recommend a good restaurant for dinner nearby?

- Intent: `off_topic` · Category: Live status, chat & guardrails · Style: reworded
- Reply: Sure thing! We are a short walk from the river in inner southeast Portland, on SE Alder St.
- Missing must_include: bakery

### [M] vague_keyword_only-1: hours

- Intent: `vague_keyword_only` · Category: Live status, chat & guardrails · Style: formal
- Reply: Could you clarify what you'd like to know? For example: "What are your opening hours?" or "Are you open on Mondays?"
- Missing must_include: Tuesday

### [M] vague_keyword_only-2: prices

- Intent: `vague_keyword_only` · Category: Live status, chat & guardrails · Style: casual
- Reply: Could you clarify what you'd like to know? For example: "How much do your items cost?" or "Do you have Wi-Fi?"
- Missing must_include: $9

