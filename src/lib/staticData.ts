// No secureStorage import to avoid Vercel build errors when secureStorage is stripped

export interface Banner {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  link: string;
}

export interface GlobalSettings {
  site_title: string;
  seo_title?: string;
  seo_description?: string;
  meta_description: string;
  logo_url: string;
  favicon_url: string;
  helpline_whatsapp: string;
  helpline_telegram: string;
  support_email: string;
  disclaimer_text: string;
  disclaimer_heading?: string;
  ethics_discrimination_text: string;
  ethics_heading?: string;
  portal_heading?: string;
  important_notice_heading?: string;
  ticker_text: string;
  animations_enabled: boolean;
  seo_keywords?: string;
  about_content?: string;
  contact_content?: string;
  privacy_content?: string;
  terms_content?: string;
  responsibility_content?: string;
  report_removal_content?: string;
  important_notice?: string;
  categories: string[];
  category_metadata?: Record<string, { meta_title?: string; meta_description?: string; heading?: string; description?: string }>;
  banners: Banner[];
  last_updated?: string;
  secure_index_title?: string;
  secure_index_subtitle?: string;
  trending_searches?: string[];
  hero_title_text?: string;
  hero_title_color?: string;
  hero_title_style?: string;
  hero_title_animation?: string;
  hero_title_subtitle?: string;
  hero_title_visible?: boolean;
  ga_tracking_id?: string;
  quick_links?: Array<{ title: string; subtitle?: string; icon?: string; color?: string; url: string }>;
  social_links?: { facebook?: string; instagram?: string; twitter?: string; linkedin?: string; youtube?: string; };
  website_faqs?: Array<{ question: string; answer: string }>;
  developers?: Array<{ id?: string; name: string; role: string; bio?: string; image_url?: string; github?: string; twitter?: string; avatar_url?: string; social?: any }>;
  // Static Pages Custom SEO
  disclaimer_meta_title?: string;
  disclaimer_meta_description?: string;
  ethics_meta_title?: string;
  ethics_meta_description?: string;
  about_meta_title?: string;
  about_meta_description?: string;
  contact_meta_title?: string;
  contact_meta_description?: string;
  privacy_meta_title?: string;
  privacy_meta_description?: string;
  terms_meta_title?: string;
  terms_meta_description?: string;
  responsibility_meta_title?: string;
  responsibility_meta_description?: string;
  report_removal_meta_title?: string;
  report_removal_meta_description?: string;
  notice_meta_title?: string;
  notice_meta_description?: string;
  developers_meta_title?: string;
  developers_meta_description?: string;
  news_meta_title?: string;
  news_meta_description?: string;
  videos_meta_title?: string;
  videos_meta_description?: string;
  categories_meta_title?: string;
  categories_meta_description?: string;
  new_apps_meta_title?: string;
  new_apps_meta_description?: string;
}

export interface NewsItem {
  id: string;
  slug: string;
  title: string;
  logo_url: string;
  image_url?: string;
  description: string;
  ceo_name: string;
  ceo_description: string;
  seo_title: string;
  seo_description: string;
  seo_keywords?: string;
  category?: string;
  og_image_url?: string;
  canonical_url?: string;
  target_region?: string;
  content: string;
  published_at?: string;
  link: string;
  read_time?: string;
  author?: string;
  description_html?: string;
  date?: string;
  tags?: string[];
  related_app_id?: string;
  created_at?: string;
  updated_at?: string;
  is_breaking?: boolean;
  is_new?: boolean;
  is_pinned?: boolean;
  sync_to_public?: boolean;
  is_published?: boolean;
  is_draft?: boolean;
}

export interface AppConfig {
  id: string;
  name: string;
  slug: string;
  seo_title?: string;
  seo_description?: string;
  seo_keywords?: string;
  og_image_url?: string;
  canonical_url?: string;
  target_region?: string;
  category: string;
  is_coming_soon?: boolean;
  publish_date?: string;
  version: string;
  file_size: string;
  developer: string;
  icon_url: string;
  screenshots: string[];
  description_html: string;
  red_box_msg: string;
  yellow_box_msg: string;
  idea_box_msg: string;
  safety_status: 'Verified' | 'Caution' | 'Unsafe';
  serial_number?: number;
  is_featured?: boolean;
  is_new?: boolean;
  is_hot?: boolean;
  release_notes?: string;
  rating?: number;
  created_at?: string;
  custom_admin_box_html?: string;
  custom_admin_box_heading?: string;
  features_html?: string;
  faqs?: {question: string; answer: string}[];
  link_configured?: boolean;
  
  video_url?: string;
  is_top_chart?: boolean;
  top_chart_category?: string;
  has_secure_link?: boolean;
  sync_to_public?: boolean;
}

export interface Review {
  id: string;
  app_id: string;
  username: string;
  rating: number;
  comment: string;
  is_approved: boolean;
}

export interface VideoItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  youtube_url: string;
  thumbnail_url?: string;
  image_url?: string;
  seo_title: string;
  meta_title?: string;
  seo_description: string;
  meta_description?: string;
  seo_keywords?: string;
  canonical_url?: string;
  og_image_url?: string;
  created_at: string;
  sync_to_public?: boolean;
  is_published?: boolean;
  is_draft?: boolean;
}

export const mockApps: any[] = [
  {
    "publish_date": "",
    "faqs": [
      {
        "answer": "<p>SpinDost is a two-player co-op puzzle game. The board is split down the middle and each of you sees only your own half. You turn your pieces with your wheel, your friend turns theirs, and a scene unlocks when the two halves line up.</p>",
        "question": "What is SpinDost?"
      },
      {
        "question": "What does the name SpinDost mean?",
        "answer": "<p>\"Dost\" is the Hindi word for friend. The name fits because the game only works when two friends talk it through together.</p>"
      },
      {
        "question": "Do I need a friend to play SpinDost?",
        "answer": "<p>For the full puzzles, yes. They are built for two players. Solo Practice lets you learn the basics on your own first.</p>"
      },
      {
        "answer": "<p>Solo Practice and the Scene Album work offline. Co-op rooms need an internet connection for both players. If a connection drops, the board pauses and picks up from the same spot once you are both back.</p>",
        "question": "Can I play SpinDost offline?"
      },
      {
        "question": "Can I chat with my friend during the game?",
        "answer": "<p>There is no text chat. You use six signals (Point Left, Point Right, Hold, Ready, Spin Again and Match) and a few emoji. For anything more detailed, talk out loud or on a call.</p>"
      }
    ],
    "features_html": "",
    "og_image_url": "",
    "yellow_box_msg": "Co-op rooms need an internet connection for both players. If either of you drops, the board pauses until you're both back online.",
    "version": "1.09.3",
    "target_region": "",
    "seo_title": "Spin Dost app (2026) new latest download",
    "screenshots": [],
    "seo_description": "Spin dost is a two-player co-op puzzle game. Each of you sees only half the board, so you have to talk it through to unlock every scene together.",
    "faqs_json": "[{\"question\":\"What is SpinDost?\",\"answer\":\"SpinDost is a two-player co-op puzzle game. The board is split down the middle and each of you sees only your own half. You turn your pieces with your wheel, your friend turns theirs, and a scene unlocks when the two halves line up.\"},{\"answer\":\"\\\"Dost\\\" is the Hindi word for friend. The name fits because the game only works when two friends talk it through together.\",\"question\":\"What does the name SpinDost mean?\"},{\"question\":\"Do I need a friend to play SpinDost?\",\"answer\":\"For the full puzzles, yes. They are built for two players. Solo Practice lets you learn the basics on your own first.\"},{\"question\":\"Can I play SpinDost offline?\",\"answer\":\"Solo Practice and the Scene Album work offline. Co-op rooms need an internet connection for both players. If a connection drops, the board pauses and picks up from the same spot once you are both back.\"},{\"answer\":\"There is no text chat. You use six signals (Point Left, Point Right, Hold, Ready, Spin Again and Match) and a few emoji. For anything more detailed, talk out loud or on a call.\",\"question\":\"Can I chat with my friend during the game?\"}]",
    "release_notes": "",
    "is_coming_soon": false,
    "is_hot": false,
    "video_url": "",
    "seo_keywords": "",
    "file_size": "35 MB",
    "serial_number": 1,
    "sync_to_public": true,
    "review_count": 0,
    "screenshots_json": "[]",
    "slug": "spin-dost",
    "custom_admin_box_heading": "",
    "is_new": false,
    "category": "Yono Slots, All Apps",
    "safety_status": "Verified",
    "updated_at": "2026-12-12T08:16:23.190Z",
    "name": "SPIN DOST",
    "reviews": 0,
    "developer": " Two Halves Studio",
    "idea_box_msg": "",
    "id": "phshl1jdg",
    "meta_title": "Spin Dost app (2026) new latest download",
    "rating": 4,
    "meta_description": "Spin dost is a two-player co-op puzzle game. Each of you sees only half the board, so you have to talk it through to unlock every scene together.",
    "custom_admin_box_html": "",
    "description_html": "<h2>SpinDost: A Co-op Puzzle Game for Two Friends</h2>\n\n<p>SpinDost is a puzzle game for two people playing together. The board is split down the middle and each of you sees only your own half. You turn your pieces with your wheel, your friend turns theirs, and a scene unlocks once the two halves line up. Everything you earn is virtual and stays inside the app.</p>\n\n<p>The name comes from <em>dost</em>, the Hindi word for friend.</p>\n\n<p><em>Last updated December 12, 2026.</em></p>\n\n<h2>How the Game Works</h2>\n<p>In most puzzle games you can see the whole board. Here you can't, and neither can your friend. You solve it by describing what's in front of you and listening to what they describe back. It's a <a href=\"https://en.wikipedia.org/wiki/Cooperative_gameplay\" target=\"_blank\" rel=\"noopener noreferrer\">cooperative game</a>, so you both finish or neither of you does.</p>\n<p>If you've played <a href=\"https://keeptalkinggame.com/\" target=\"_blank\" rel=\"noopener noreferrer\">Keep Talking and Nobody Explodes</a>, the feeling is similar: one of you has information the other doesn't.</p>\n\n<h2>Starting a Game With a Friend</h2>\n<ol>\n  <li>Open a room and share the short friend code.</li>\n  <li>Your friend types in the code and joins.</li>\n  <li>You both see the same board with a line down the middle, but only your own side.</li>\n  <li>Describe what you see, agree on a plan, and spin your wheels.</li>\n  <li>When the halves match, you both confirm and the scene unlocks.</li>\n</ol>\n\n<h2>What Playing Sounds Like</h2>\n<p>Say there's a piece on the center line. You might say, \"Mine is a blue triangle pointing to the top right. What's yours?\" Your friend looks and says, \"Orange triangle, pointing down.\" So those two don't match yet. Your friend spins once, tells you what changed, and you check again.</p>\n<p>That's most of the game. Pieces on the center line are the ones you can both see, so start with those and work outward from there.</p>\n\n<h2>Wheels, Pieces and Matching</h2>\n<p>Each player has one wheel with eight stops. One spin moves it a single stop, and each stop turns the pieces on your side by a fixed angle. You can't move a piece any other way.</p>\n<p>You can both spin at once. The board only checks for a match when you both press Ready, so one of you can't undo the other's move without noticing. If the edges line up, the scene unlocks. If they don't, the board shows which pieces are still off and you go again.</p>\n\n<h2>Signals Instead of a Chat Box</h2>\n<p>There's no typing in a room. You get six signals: Point Left, Point Right, Hold, Ready, Spin Again and Match. Each plays a short animation on both screens, and there are a few emoji for quick reactions.</p>\n<p>Chat is left out on purpose, because it pulls people off the board. If you need to explain something, say it out loud. The signals are just for the quick stuff.</p>\n\n<h2>Agreed Edges</h2>\n<p>When you both send Match on a piece along the center line, that edge gets marked as agreed. A small shared marker appears on the line, so you can both see what's settled and what's still open.</p>\n<p>It's there for long sessions. After twenty minutes it's easy to forget which pieces you already checked, and you end up describing the same one twice. The markers keep track for you.</p>\n<p>Agreed Edges only records what you've agreed on. It doesn't suggest moves, show the answer, or change the Ready check. If you realize an edge was marked wrong, either of you can remove the marker by sending Hold on it.</p>\n\n<h2>Solo Practice</h2>\n<p>Solo Practice puts both halves of the board on one screen with a single wheel. Use it to get a feel for how pieces connect across the center line before you play with someone. After each try you can view the solution and see why it works. It works offline.</p>\n\n<h2>The Scene Album and Dost Notes</h2>\n<p>Every puzzle you solve unlocks a scene, like a rooftop at dusk, a train platform, a garden gate or a street market. They're added to your album in the order you solve them, with the name of the friend you played with.</p>\n<p>After a scene unlocks, each of you can leave a note of up to two lines on it. Only the two of you can see it, and you can delete your own whenever you want.</p>\n\n<h2>Accessibility</h2>\n<p>The two halves of the board are clearly separated, so you always know which side is yours. The wheels are large. Every pointer position has a text label as well as a color, so you never have to rely on color alone. Every signal has a visual animation, so you can play with the sound off. Motion can be reduced and text size can be increased on every screen. The <a href=\"https://www.w3.org/WAI/standards-guidelines/wcag/\" target=\"_blank\" rel=\"noopener noreferrer\">Web Content Accessibility Guidelines</a> are a good reference if you want to read more about these choices.</p>\n\n<h2>Connection and Rewards</h2>\n<p>Co-op rooms need an internet connection for both players. If a connection drops, the board pauses and picks up from the same spot once you're both back. Solo Practice and the Scene Album work offline.</p>\n<p>Scenes, emoji sets and album frames are earned by playing. They can't be bought or traded and have no value outside the app.</p>\n\n<h2>Tips for Your First Game</h2>\n<ul>\n  <li>Finish three Solo Practice layouts before you invite someone.</li>\n  <li>Agree on what Hold means before your first spin, so either of you can pause without it feeling rude.</li>\n  <li>Leave a Dost Note on your first scene.</li>\n</ul>",
    "icon_url": "https://res.cloudinary.com/dbbsc0dr/image/upload/v1797063375/uploads/zgzv2ntnwfj8wgjoju34.webp",
    "red_box_msg": "Only share your friend code with someone you trust. If it gets shared too widely, the room owner can reset it and get a new one.",
    "canonical_url": "/app/spin-dost",
    "created_at": "2026-12-12T03:10:39.594Z",
    "has_secure_link": false
  },
  {
    "sync_to_public": true,
    "category": "All Apps, Yono Cards",
    "created_at": "2026-12-12T17:05:08.750Z",
    "idea_box_msg": "",
    "name": "JAIHO 91",
    "developer": "Crimson Deck Studios",
    "version": "1.06.0",
    "canonical_url": "/app/jaiho-91",
    "screenshots": [],
    "screenshots_json": "[]",
    "meta_title": "Jaiho 91 app (2026) latest | All Yono Games",
    "rating": 4,
    "custom_admin_box_html": "",
    "is_coming_soon": false,
    "updated_at": "2026-12-12T17:24:26.242Z",
    "yellow_box_msg": "",
    "is_new": true,
    "serial_number": 2,
    "seo_title": "Jaiho 91 app (2026) latest | All Yono Games",
    "icon_url": "https://res.cloudinary.com/dbbsc0dr/image/upload/v1797094879/uploads/xxdommc3q9rmkr7megwt.webp",
    "reviews": 0,
    "faqs_json": "[{\"answer\":\"Users can locate the official Jaiho 91 listing through supported Android app stores or verified distribution pages, review the requested permissions, and install the latest build directly on a compatible device.\",\"question\":\"How do users download Jaiho 91?\"},{\"answer\":\"After opening the app, players pick either 13-Card Rummy or Teen Patti from the lobby. Rummy requires arranging 13 cards into valid sequences and sets before an opponent declares, while Teen Patti compares three-card hand rankings at showdown.\",\"question\":\"How do you play Jaiho 91?\"},{\"answer\":\"All tables operate on free virtual chips rather than real currency. Players start with an initial chip balance and can top it up through daily lobby check-ins; chips have no cash value and cannot be withdrawn.\",\"question\":\"How does the virtual coin system work?\"},{\"question\":\"Does Jaiho 91 require an internet connection or registration?\",\"answer\":\"No. Matches run locally against AI opponents without requiring account creation, phone number verification, or an active mobile data connection.\"}]",
    "red_box_msg": "",
    "og_image_url": "",
    "is_hot": true,
    "safety_status": "Verified",
    "publish_date": "",
    "faqs": [
      {
        "question": "How do users download Jaiho 91?",
        "answer": "<p>Users can locate the official Jaiho 91 listing through supported Android app stores or verified distribution pages, review the requested permissions, and install the latest build directly on a compatible device.</p>"
      },
      {
        "question": "How do you play Jaiho 91?",
        "answer": "<p>After opening the app, players pick either 13-Card Rummy or Teen Patti from the lobby. Rummy requires arranging 13 cards into valid sequences and sets before an opponent declares, while Teen Patti compares three-card hand rankings at showdown.</p>"
      },
      {
        "question": "How does the virtual coin system work?",
        "answer": "<p>All tables operate on free virtual chips rather than real currency. Players start with an initial chip balance and can top it up through daily lobby check-ins; chips have no cash value and cannot be withdrawn.</p>"
      },
      {
        "answer": "<p>No. Matches run locally against AI opponents without requiring account creation, phone number verification, or an active mobile data connection.</p>",
        "question": "Does Jaiho 91 require an internet connection or registration?"
      }
    ],
    "meta_description": "Read the Jaiho 91 guide on All Yono Games. Explore offline 13-Card Rummy and Teen Patti rules, virtual chip modes, controls, and practical table tips.",
    "custom_admin_box_heading": "",
    "description_html": "<h2>What Jaiho 91 Offers for Casual Card Players</h2>\n<p><strong>Last Updated:</strong> December 12, 2026 | <strong>Version:</strong> 1.06.0</p>\n\n<p>Finding a simple card app that lets you jump straight into a round without registration walls or cluttered menus is harder than it sounds. <strong>Jaiho 91</strong> takes a stripped-back approach by bringing two classic Indian card formats—13-Card Rummy and Teen Patti—into one lightweight hub. Moving from a slower, strategy-heavy Rummy hand to a quick three-card Teen Patti round takes only a couple of taps from the main screen.</p>\n\n<p>The layout is built around low-pressure offline play. Tables stick to a clean green felt background, high-contrast card numbers, and straightforward action buttons with no pop-ups blocking the deck. Because every room runs on free virtual chips against computer-controlled opponents, players can open a quick match whenever they have spare time and leave without losing progress.</p>\n\n<h2>Lobby Layout and Getting Started</h2>\n\n<p>Launching the app for the first time skips account sign-ups, phone numbers, and OTP screens. Players enter the main lobby immediately as guests with a starting balance of virtual chips shown at the top bar. A settings icon sits beside the balance for adjusting background music, card-dealing sound effects, and default sorting preferences.</p>\n\n<p>The dashboard keeps navigation minimal. Both 13-Card Rummy and Teen Patti appear as large, clearly labeled tiles in the center of the screen. Since both rooms use the same control layout and table flow, learning one mode makes it easy to switch into the other right away.</p>\n\n<h2>Rules and Turn Flow Inside Jaiho 91</h2>\n\n<p>Each room follows traditional Indian card rules. In 13-Card <a href=\"https://en.wikipedia.org/wiki/Rummy\" target=\"_blank\" rel=\"noopener noreferrer\">Rummy</a>, the goal is to group all 13 cards into valid sequences and sets before an AI seat declares. A legal winning hand must include at least two sequences, and one of those must be a <strong>pure sequence</strong> formed without jokers or wild cards.</p>\n\n<p><a href=\"https://www.pagat.com/vying/teenpatti.html\" target=\"_blank\" rel=\"noopener noreferrer\">Teen Patti</a> runs at a faster tempo. Every seat receives three face-down cards, and the pot goes to the strongest three-card combination at showdown or the last player standing after virtual chip bets. During a standard 13-Card Rummy round, a turn moves through five basic steps:</p>\n\n<ol>\n  <li>The automated dealer hands out 13 cards to each rack and flips one card face-up to begin the open discard pile.</li>\n  <li>Tapping the <strong>Sort</strong> button organizes the hand by suit so partial sequences stand out immediately.</li>\n  <li>When the turn indicator highlights, the player draws one card from either the closed deck or the open discard pile.</li>\n  <li>The drawn card is placed into the rack to strengthen or finish a sequence or set.</li>\n  <li>One unneeded card is discarded to end the turn, or moved into the Finish slot once the remaining 13 cards form a valid declaration.</li>\n</ol>\n\n<h3>Screen Controls and Card Handling</h3>\n\n<p>Holding 13 cards on a compact phone display can feel tight if the spacing is poor. This interface spreads the card fan along the bottom edge with enough room for thumb dragging, reducing accidental drops. Players can slide individual cards left or right manually, or highlight multiple cards and tap <strong>Group</strong> to lock them into a clean cluster.</p>\n\n<h3>Scoring and Hand Rankings</h3>\n\n<p>Scoring depends on the chosen room. In Rummy, ungrouped cards left in hand when another seat declares count as penalty points based on face value—making an early pure sequence the best way to limit point loss. In Teen Patti, hands follow the standard six-tier order from highest to lowest: <strong>Trail</strong> (three of a kind), <strong>Pure Sequence</strong> (straight flush), <strong>Sequence</strong> (straight), <strong>Color</strong> (flush), <strong>Pair</strong>, and <strong>High Card</strong>.</p>\n\n<h3>Built-In Hints and Validation</h3>\n\n<p>For players still getting comfortable with 13-card melds, an optional hint tool sits on the table. Tapping it highlights cards that fit into potential runs and marks isolated high-value cards that are safer to discard. If a player attempts to declare without a pure sequence, the interface flags the ungrouped cards instead of ending the round immediately, making it easy to spot the mistake.</p>\n\n<h2>Available Game Modes</h2>\n\n<p>Rather than filling the lobby with dozens of near-identical rooms, the app sticks to three offline formats that load without matchmaking queues.</p>\n\n<table>\n  <thead>\n    <tr>\n      <th>Mode</th>\n      <th>Average Round</th>\n      <th>Turn Pace</th>\n      <th>Opponents</th>\n      <th>Goal</th>\n    </tr>\n  </thead>\n  <tbody>\n    <tr>\n      <td>13-Card Rummy</td>\n      <td>3–5 minutes</td>\n      <td>Standard (30s)</td>\n      <td>Offline AI</td>\n      <td>First valid meld declaration</td>\n    </tr>\n    <tr>\n      <td>Teen Patti Classic</td>\n      <td>1–2 minutes</td>\n      <td>Quick (15s)</td>\n      <td>Offline AI</td>\n      <td>Best 3-card hand at showdown</td>\n    </tr>\n    <tr>\n      <td>Guided Practice</td>\n      <td>Open</td>\n      <td>Relaxed</td>\n      <td>Offline AI</td>\n      <td>Complete valid melds with live hints</td>\n    </tr>\n  </tbody>\n</table>\n\n<p>Because the AI seats run locally on the device, matches stay active even when mobile data drops or Wi-Fi is switched off. The computer opponents play at a steady pace without stalling the turn clock.</p>\n\n<h2>Device Compatibility and Offline Use</h2>\n\n<p>By skipping heavy 3D effects, the app stays lightweight enough for standard Android phones, including older budget models with limited memory. The landscape table places primary buttons—such as Pack, Show, Sort, and Declare—near the outer edges for thumb access while keeping the center felt uncluttered.</p>\n\n<p>Offline play also keeps battery use and mobile data consumption low during travel. Switching apps to answer a call or message pauses the active table automatically so players can return to the same hand afterward.</p>\n\n<h2>Virtual Chips, Ads, and Privacy Overview</h2>\n\n<p>Everything inside the app runs on a closed virtual chip system. There are no real-money deposits, cash withdrawals, or paid shortcuts; every player uses free chips intended purely for casual play. To stay free, the app may show occasional ads between rounds when connected to the internet, though banners do not appear over active turns.</p>\n\n<p>On the privacy side, the app does not ask for personal details such as a name, email address, or phone number. Basic technical data like device identifiers may be used by ad networks or crash logs when online. Users who prefer a completely local session without ads can switch off mobile data or Wi-Fi while playing.</p>\n\n<h2>Practical Table Habits for Better Rounds</h2>\n\n<ul>\n  <li><strong>Secure the pure sequence early:</strong> In 13-Card Rummy, completing a natural three-card run first matters more than chasing high-rank sets.</li>\n  <li><strong>Hold middle cards longer:</strong> Cards like 5, 6, and 7 connect in two directions, while isolated face cards carry heavier penalty points if an AI seat finishes fast.</li>\n  <li><strong>Watch open-pile draws:</strong> Noticing which cards computer opponents pick from the discard pile helps avoid feeding them an adjacent card on the next turn.</li>\n  <li><strong>Fold weak Teen Patti hands early:</strong> Holding an unconnected low High Card rarely pays off; packing early saves virtual chips for stronger hands like Pairs, Colors, or Sequences.</li>\n</ul>\n\n<h2>Version 1.06.0 Update Notes</h2>\n\n<p>Released on December 12, 2026, version 1.06.0 adds an updated <strong>Daily Check-In Reward</strong> inside the lobby. Opening the app once a day allows players to claim a small stack of free virtual chips, with consecutive days increasing the daily bonus. The check-in counter works offline as well, and like all chips in the app, these rewards carry no cash value.</p>\n\n<p><em>Informational overview published on All Yono Games | Updated December 12, 2026 (Version 1.06.0).</em></p>",
    "features_html": "",
    "review_count": 0,
    "file_size": "35 MB",
    "release_notes": "",
    "seo_keywords": "Jaiho 91, Jaiho 91 game, Jaiho 91 app, Jaiho 91 rummy, Jaiho 91 teen patti, offline rummy card game, All Yono Games",
    "slug": "jaiho-91",
    "seo_description": "Read the Jaiho 91 guide on All Yono Games. Explore offline 13-Card Rummy and Teen Patti rules, virtual chip modes, controls, and practical table tips.",
    "id": "uxzpmbb0y",
    "video_url": "",
    "target_region": "",
    "has_secure_link": false
  },
  {
    "serial_number": 3,
    "screenshots": [],
    "sync_to_public": true,
    "name": "1 2 3 RUMMY",
    "reviews": 0,
    "seo_keywords": "123Rummy 2026, 123Rummy latest app review, 123Rummy v2.5.0, Triple Table rummy mode, Best of Three 13 card rummy, offline rummy trainer Android, rummy hand review tool, four color deck rummy",
    "review_count": 0,
    "safety_status": "Verified",
    "meta_description": "123Rummy 2026 latest app review covering the 3-step learning path, Triple Table mode, offline practice, and v2.5.0 updates.",
    "description_html": "<p><strong>Version:</strong> 2.5.0 &nbsp;|&nbsp; <strong>Updated:</strong> December 12, 2026</p>\n\n<p>Most 13-card rummy apps drop new users straight onto a live timer and expect them to figure out pure sequences on the fly. <strong>123Rummy</strong> flips that order. Built around a simple three-part philosophy, the app pairs a structured rule trainer with compact match formats and post-game hand replays—giving beginners room to learn and regulars a faster, cleaner table.</p>\n\n<h2>The Idea Behind the \"123\" Structure</h2>\n<p>The number in the title is not random branding. It maps to three specific pillars inside the app:</p>\n<ul>\n  <li><strong>Three learning stages:</strong> Guided rules first, offline bot practice second, and standard rooms third.</li>\n  <li><strong>Three-round matches:</strong> Its signature <em>Best of Three</em> mode keeps full games short and balanced.</li>\n  <li><strong>Three-seat tables:</strong> Smaller <em>Triple Table</em> rooms cut down waiting time between turns.</li>\n</ul>\n<p>Experienced card players do not have to sit through tutorials—the onboarding track can be skipped from the very first screen.</p>\n\n<h2>Inside the 1-2-3 Onboarding Track</h2>\n\n<h3>Stage 1: Interactive Rule Drills</h3>\n<p>Short, tappable mini-lessons introduce sequences, sets, wild jokers, and penalty scoring. Each topic wraps up with a quick hands-on card-sorting check so the logic sticks before a real hand begins.</p>\n\n<h3>Stage 2: Offline Bot Tables</h3>\n<p>Practice rooms run locally against AI opponents with zero internet required. Two assistive toggles are available here: <strong>Hint Mode</strong> (highlights viable groupings) and <strong>Declare Check</strong> (verifies whether a hand is legal before finishing).</p>\n\n<h3>Stage 3: Standard Tables</h3>\n<p>Moving to live rooms turns off all live hints so every seat faces identical conditions. Once a match concludes, players still have access to <strong>Hand Review</strong> to inspect key discards.</p>\n\n<h2>13-Card Rummy Rules &amp; Turn Flow</h2>\n<p>Every deal follows classic Indian 13-card rummy mechanics:</p>\n<ol>\n  <li>Each seat receives 13 cards; one card flips face-up to open the discard pile.</li>\n  <li>On a turn, the active player draws one card from the closed stock or the top discard.</li>\n  <li>One unwanted card goes back to the discard pile to close the turn.</li>\n  <li>When all 13 remaining cards form valid melds, the extra 14th card is placed in the Finish slot to declare.</li>\n</ol>\n\n<h3>Valid Melds &amp; Joker Limits</h3>\n<p>A legal declaration requires at least two sequences (three or more consecutive cards of the same suit), and at least one must be a <strong>pure sequence</strong> containing no joker. Printed or wild jokers can fill gaps in secondary sequences or in sets (three or four cards of identical rank across different suits).</p>\n\n<h3>How Deadwood Points Count</h3>\n<p>Numbered cards carry their face value, while Aces, Kings, Queens, and Jacks count as 10 points each. When another seat declares, every ungrouped card left in hand adds to the penalty score—meaning stranded face cards hurt quickly.</p>\n\n<h2>Game Modes at a Glance</h2>\n<table>\n  <thead>\n    <tr>\n      <th>Mode</th>\n      <th>Table Setup</th>\n      <th>Connection</th>\n      <th>Core Appeal</th>\n    </tr>\n  </thead>\n  <tbody>\n    <tr>\n      <td>Best of Three</td>\n      <td>3 consecutive rounds, cumulative score</td>\n      <td>Online</td>\n      <td>Prevents one lucky deal from deciding the match</td>\n    </tr>\n    <tr>\n      <td>Triple Table</td>\n      <td>3 players per table</td>\n      <td>Online</td>\n      <td>Faster turns and sharper discard tracking</td>\n    </tr>\n    <tr>\n      <td>Quick Duel</td>\n      <td>1v1 single round</td>\n      <td>Online</td>\n      <td>Fast head-to-head session</td>\n    </tr>\n    <tr>\n      <td>Private Table</td>\n      <td>Custom room code &amp; invite link</td>\n      <td>Online</td>\n      <td>Closed sessions with family or friends</td>\n    </tr>\n    <tr>\n      <td>Practice</td>\n      <td>Solo vs. computer bots</td>\n      <td>Offline</td>\n      <td>Testing strategies with hints enabled</td>\n    </tr>\n  </tbody>\n</table>\n\n<h2>Standout Tools That Separate It From Basic Rummy Apps</h2>\n\n<h3>Post-Match Hand Review</h3>\n<p>Few casual card apps show where a round actually slipped away. After a game ends, Hand Review replays turns chronologically and flags discards that broke up stronger sequences.</p>\n\n<h3>Accessibility &amp; Four-Color Deck</h3>\n<p>Alongside one-tap <strong>Auto-Group</strong> and drag-or-tap controls, settings include adjustable text sizes, a left-handed control flip, sound/vibration toggles, and a <strong>four-color deck</strong> option—giving Spades, Hearts, Diamonds, and Clubs four distinct colors for quick scanning on smaller screens.</p>\n\n<h3>Personal Stat Tracking</h3>\n<p>The profile tab logs total rounds played, average penalty score per deal, and valid declaration rate, letting players measure real progress across sessions.</p>\n\n<h2>Social Rooms, Cosmetics &amp; Fair Play</h2>\n<p>Private rooms support shareable links that guide new guests straight from the app store into the host's table after installation. To keep lobbies calm, free-form text chat is replaced with preset quick phrases, emotes, and one-tap mute or report buttons.</p>\n\n<p>Progression stays purely visual. Completing weekly goals, earning milestone badges, and finishing rounds grant virtual coins used to unlock card backs, avatar frames, and felt themes. Coins cannot be bought, hold no cash value, and never affect card shuffles or table odds.</p>\n\n<h2>Performance, Offline Storage &amp; Caveats</h2>\n<p>Lightweight 2D rendering keeps storage footprint and battery draw low on standard Android devices. Stats and cosmetic unlocks save locally by default, with optional cloud backup available before switching phones.</p>\n<ul>\n  <li><strong>Check regional variations:</strong> Local house rules for jokers or point caps can differ, so skimming the in-app rules tab before joining a live room avoids confusion.</li>\n  <li><strong>Signal matters online:</strong> Unstable data affects live and private rooms, though offline bot mode remains unaffected.</li>\n  <li><strong>Turn on backup early:</strong> Without linking an optional backup, unlocked badges and themes stay tied to the current device.</li>\n</ul>\n\n<h2>Quick Strategy Notes for Cleaner Rounds</h2>\n<ul>\n  <li>Lock in a pure sequence first before building three-of-a-kind sets.</li>\n  <li>Drop disconnected 10-point face cards early if they show no nearby suit links.</li>\n  <li>Review just one or two turning points in Hand Review after a tough loss instead of scrubbing every single move.</li>\n  <li>Try Triple Table rooms if six-seat tables feel too slow to track discards.</li>\n</ul>",
    "category": "All Apps, Yono Cards",
    "custom_admin_box_html": "",
    "developer": "Cedar Deck Studio",
    "is_hot": false,
    "og_image_url": "",
    "id": "tickh40fk",
    "features_html": "",
    "yellow_box_msg": "",
    "release_notes": "",
    "is_new": true,
    "publish_date": "",
    "target_region": "",
    "is_coming_soon": false,
    "custom_admin_box_heading": "",
    "faqs": [
      {
        "answer": "<p>Open Google Play or an authorized Android app store, search for 123Rummy by Cedar Deck Studio, check that version 2.5.0 matches your device requirements, and tap Install.</p>",
        "question": "How to download the latest 123Rummy 2026 version?"
      },
      {
        "answer": "<p><strong>It splits onboarding into three optional stages:</strong> quick interactive rule drills, offline bot tables with hints enabled, and standard online rooms where hints switch off automatically.</p>",
        "question": "How does the 1-2-3 mode work in 123Rummy?"
      },
      {
        "answer": "<p>Yes. Both the interactive lessons and AI practice tables run offline, while live multiplayer rooms, Best of Three matches, and private invite tables require Wi-Fi or mobile data.</p>",
        "question": "Can 123Rummy be played offline without internet?"
      },
      {
        "answer": "<p>It runs strictly on free virtual coins earned through regular matches and weekly goals. Coins cannot be bought or cashed out and only unlock visual extras like card backs and felt themes</p>",
        "question": "Does 123Rummy use real money or free virtual coins?"
      }
    ],
    "updated_at": "2026-12-12T17:20:17.996Z",
    "seo_title": "123 Rummy App Review (2026) – Latest Features & Modes",
    "faqs_json": "[{\"question\":\"How to download the latest 123Rummy 2026 version?\",\"answer\":\"Open Google Play or an authorized Android app store, search for 123Rummy by Cedar Deck Studio, check that version 2.5.0 matches your device requirements, and tap Install.\"},{\"question\":\"How does the 1-2-3 mode work in 123Rummy?\",\"answer\":\"It splits onboarding into three optional stages: quick interactive rule drills, offline bot tables with hints enabled, and standard online rooms where hints switch off automatically.\"},{\"question\":\"Can 123Rummy be played offline without internet?\",\"answer\":\"Yes. Both the interactive lessons and AI practice tables run offline, while live multiplayer rooms, Best of Three matches, and private invite tables require Wi-Fi or mobile data.\"},{\"question\":\"Does 123Rummy use real money or free virtual coins?\",\"answer\":\"It runs strictly on free virtual coins earned through regular matches and weekly goals. Coins cannot be bought or cashed out and only unlock visual extras like card backs and felt themes\"}]",
    "icon_url": "https://res.cloudinary.com/dbbsc0dr/image/upload/v1797095718/uploads/svvj2ywgjy4l87yjxrnt.png",
    "version": "2.5.0",
    "meta_title": "123 Rummy App Review (2026) – Latest Features & Modes",
    "screenshots_json": "[]",
    "rating": 4,
    "canonical_url": "/app/1-2-3-rummy",
    "red_box_msg": "",
    "slug": "1-2-3-rummy",
    "idea_box_msg": "",
    "video_url": "",
    "file_size": "45 MB",
    "created_at": "2026-12-12T17:20:16.028Z",
    "seo_description": "123Rummy 2026 latest app review covering the 3-step learning path, Triple Table mode, offline practice, and v2.5.0 updates.",
    "has_secure_link": false
  }
];

export const saveMockApps = (apps: any[]) => {
  try {
    localStorage.setItem('store_apps', JSON.stringify(apps));
  } catch (e) {
    console.warn('saveMockApps storage failed:', e);
  }
  mockApps.splice(0, mockApps.length, ...apps);
};

export const mockSettings: any = {
  "site_title": "AllYonoGame",
  "meta_description": "Explore all kinds of Yono mobile games on AllYonoGame. Read structured app profiles, game details, and publisher information in one place.",
  "logo_url": "https://res.cloudinary.com/dbbsc0dr/image/upload/v1797056568/uploads/tdqlzphaozpltnbswd9b.png",
  "favicon_url": "https://res.cloudinary.com/dbbsc0dr/image/upload/v1797056568/uploads/tdqlzphaozpltnbswd9b.png",
  "helpline_whatsapp": "",
  "helpline_telegram": "",
  "support_email": "support@alyonogame.com",
  "disclaimer_text": "<p><strong>Effective Date:</strong> 12 December 2026</p>\n\n<p>Everything published on <strong>AllYonoGame</strong> (<a href=\"https://alyonogame.com/\">alyonogame.com</a>) is provided strictly for general informational purposes to help visitors find, compare, and understand all kinds of Yono games before deciding whether to install them. Nothing on this website constitutes technical, financial, or legal advice.</p>\n\n<h2>1. Listings Are Not Endorsements</h2>\n<p>Including a game in our directory does not mean we endorse, recommend, or vouch for it. We write plain-language profiles so you can see who publishes an app, how it works, and what to expect before downloading. The decision to install or use any mobile game is always yours.</p>\n<p>Where a listing confirms an official app store page or verified publisher website, that confirmation means only one thing: on the date we checked, the outbound link matched the developer's public source. It is not a safety guarantee, a security audit, or a promise that the app is bug-free.</p>\n\n<h2>2. Accuracy, Review Limits &amp; App Updates</h2>\n<p>Every game profile on AllYonoGame is compiled from publicly available records on the review date shown—such as official <a href=\"https://play.google.com/\" target=\"_blank\" rel=\"noopener noreferrer\">Google Play</a> or <a href=\"https://www.apple.com/in/app-store/\" target=\"_blank\" rel=\"noopener noreferrer\">Apple App Store</a> listings, developer websites, and published game rules.</p>\n<p>We do not inspect proprietary source code, decompile APK files, or test every update of every game. Because mobile publishers frequently push updates without notifying directories—changing game mechanics, increasing ads, altering permissions, or transferring ownership—a profile may become outdated after its review date. Always check the live store page before installing any app.</p>\n\n<h2>3. Virtual Coins, In-App Purchases &amp; Real-Money Boundaries</h2>\n<p>AllYonoGame is an informational directory, not a gaming operator. Free-to-play mobile games typically earn revenue through advertisements and optional in-app purchases, and any virtual coins, chips, or points won inside a free game have zero cash value.</p>\n<p>Once you install a third-party app, any money spent on virtual items or subscriptions is strictly between you and the app store or developer. AllYonoGame cannot issue refunds, reverse transactions, or recover lost purchases. If a listed app changes after our review to add unauthorized real-money deposits or deceptive cash-out schemes, stop using it and flag it immediately through our <a href=\"/report-removal\">Report &amp; Removal</a> page so we can quarantine the link.</p>\n\n<h2>4. External Links &amp; Zero APK Hosting</h2>\n<p>AllYonoGame does not host, store, mirror, or distribute APK files or installation packages on our servers. Clicking an outbound link takes you off <code>alyonogame.com</code> to an external app store or publisher website, where that platform's own terms and privacy policy apply. For how we handle technical data while you browse our site, see our <a href=\"/privacy\">Privacy Policy</a>.</p>\n<p>We have no control over third-party websites or the files they serve. To the fullest extent permitted by Indian law, AllYonoGame is not responsible for malware, corrupted files, device issues, data loss, or misleading practices encountered on external sites.</p>\n\n<h2>5. Independence From SBI &amp; Game Publishers</h2>\n<p>AllYonoGame is completely independent. We do not accept payment to list games, alter reviews, or push apps higher in our directory, as outlined in our <a href=\"/ethics\">Ethics Policy</a>.</p>\n<ul>\n  <li><strong>No connection to State Bank of India (SBI):</strong> We have zero affiliation, partnership, or connection with <a href=\"https://sbi.co.in/\" target=\"_blank\" rel=\"noopener noreferrer\">State Bank of India (SBI)</a>, the official YONO SBI banking app, or any bank or financial institution. The term \"Yono\" is used here strictly in its common search sense to describe a category of mobile games.</li>\n  <li><strong>Third-party trademarks:</strong> We do not own, develop, or operate any of the games listed. All game titles, publisher names, and app icons belong to their respective owners and are used solely to identify and review the apps under our <a href=\"/terms\">Terms of Service</a> and <a href=\"/notice\">Site Notice</a>.</li>\n</ul>\n\n<h2>6. Reporting Mistakes or Outdated Listings</h2>\n<p>If you spot an inaccurate detail, a broken or suspicious link, or a game that no longer meets our directory rules, flag it through our <a href=\"/report-removal\">Report &amp; Removal</a> page, message us via <a href=\"/contact\">Contact</a>, or write directly to our Grievance Officer:</p>\n<address>\n  <strong>Rahul Khan</strong> — Grievance Officer, AllYonoGame<br>\n  Email: <a href=\"mailto:rahulkhan@alyonogame.com\">rahulkhan@alyonogame.com</a>\n</address>\n",
  "ethics_discrimination_text": "<p><strong>Effective Date:</strong> 12 December 2026</p>\n\n<p>Search results for Yono games are crowded with copy-paste blogs, fake download buttons, and pages that call every app the \"best.\" <strong>AllYonoGame</strong> (<a href=\"https://alyonogame.com/\">alyonogame.com</a>) was built to be the opposite—a plain, independent directory where you can find and check details on all kinds of Yono games without hype or hidden traps.</p>\n\n<p>This page explains the editorial rules we follow to keep our listings honest, along with practical safety habits for downloading and playing mobile games.</p>\n\n<h2>1. How We Keep Our Directory Honest</h2>\n<p>Every game profile on AllYonoGame is written and maintained under four strict standards:</p>\n\n<h3>No Paid Rankings or Bought Placements</h3>\n<p>Game publishers cannot pay to get listed, buy a top spot in a category, or influence what we write. Every app is checked using the same editorial criteria, which you can learn more about on our <a href=\"/about\">About Us</a> page.</p>\n\n<h3>Clear Facts, Not Hype</h3>\n<p>We write from publicly verifiable records—official app store listings, developer websites, and published game rules. We do not invent star ratings or post fake user reviews. If we cannot verify who built an app or confirm its official source, we say so plainly and leave the download link out.</p>\n\n<h3>Strict Boundaries on Real-Money Features</h3>\n<p>AllYonoGame is an informational directory for free-to-play mobile games where virtual coins, chips, or points stay inside the game and have zero cash value. We do not operate gambling services, and apps that add unauthorized cash deposits, betting, or deceptive withdrawal schemes are removed.</p>\n\n<h3>Fast Corrections When Apps Change</h3>\n<p>Developers update their apps without warning. If a visitor reports that a listed game has switched to a suspicious link, added unauthorized real-money features, or started acting unsafely, we disable the outbound link first—usually within 24 hours—and verify the facts afterward under our <a href=\"/report-removal\">Report &amp; Removal</a> process.</p>\n\n<h2>2. Phone &amp; Download Safety</h2>\n<p>AllYonoGame never hosts, stores, or mirrors APK files on our servers (see our <a href=\"/disclaimer\">Disclaimer</a> and <a href=\"/terms\">Terms of Service</a>). Even when you follow an outbound link to an official store, three quick checks protect your device:</p>\n<ul>\n  <li><strong>Match the developer name:</strong> Popular card and board games have dozens of look-alike clones. Check that the publisher name on <a href=\"https://play.google.com/\" target=\"_blank\" rel=\"noopener noreferrer\">Google Play</a> or the <a href=\"https://www.apple.com/in/app-store/\" target=\"_blank\" rel=\"noopener noreferrer\">Apple App Store</a> matches the official maker.</li>\n  <li><strong>Check requested permissions:</strong> A card, puzzle, or arcade game has no reason to read your SMS inbox, call logs, or contacts. If an app asks for unrelated access, skip it.</li>\n  <li><strong>Avoid \"mod\" and \"hacked\" APKs:</strong> Websites, Telegram channels, and short videos promising \"unlimited coins\" or \"winning tricks\" are one of the most common ways malware and spyware get onto phones.</li>\n</ul>\n<p>A legitimate free mobile game will never ask for your bank account number, UPI PIN, card CVV, or SMS OTP. Never share those details with anyone claiming to be game support or promising a prize.</p>\n\n<h2>3. Healthy Play &amp; Spending Limits</h2>\n<p>Free-to-play games are engineered with daily streaks, countdown timers, and \"one more round\" prompts to keep you tapping. Decide how long you want to play before opening an app, take breaks every half hour, and avoid playing right before sleep. If a game starts cutting into your studies, work, or rest, step away for a few days.</p>\n<p>Small in-app purchases for extra coins, lives, or themes add up quickly. Set a fixed monthly budget if you spend inside games, and turn on password or fingerprint confirmation for every purchase in your app store settings. Remember that winning virtual chips in a free card or arcade game has no cash value and says nothing about real-world odds.</p>\n\n<h2>4. Safety for Parents &amp; Shared Family Phones</h2>\n<p>If younger family members play games on a shared phone, set up <strong>Google Family Link</strong> (Android) or <strong>Apple Screen Time</strong> (iOS) to cap daily play time and require approval before new apps are installed. Keep UPI apps, banking apps, and saved cards locked behind a separate PIN that children do not know.</p>\n<p>Many online board and card games include public rooms with live text or voice chat, so check an app's multiplayer features before handing over the phone. It also helps to show kids how to recognize pop-up ads, since many ad banners are designed to look like real \"Play\" or \"Collect\" buttons.</p>\n\n<h2>5. Free &amp; Official Help in India</h2>\n<p>If gaming stops feeling like a break and starts hurting your sleep, studies, work, or finances—or if you have been targeted by a scam app—confidential, official support is available across India:</p>\n\n<h3>Wellbeing &amp; Gaming Overuse</h3>\n<ul>\n  <li><strong><a href=\"https://telemanas.mohfw.gov.in/\" target=\"_blank\" rel=\"noopener noreferrer\">Tele-MANAS</a>:</strong> Call <strong>14416</strong> or <strong>1800-891-4416</strong> (free, 24/7 government helpline available in major Indian languages).</li>\n  <li><strong>KIRAN Helpline:</strong> Call <strong>1800-599-0019</strong> for 24/7 confidential mental health support.</li>\n  <li><strong><a href=\"https://nimhans.ac.in/\" target=\"_blank\" rel=\"noopener noreferrer\">NIMHANS</a> SHUT Clinic (Bengaluru):</strong> Specialized guidance for technology and gaming overuse.</li>\n</ul>\n\n<h3>Cyber Fraud &amp; Scam Apps</h3>\n<p>If a fake app or website has tricked you into sending money or stolen your personal details, report it immediately on the <a href=\"https://cybercrime.gov.in/\" target=\"_blank\" rel=\"noopener noreferrer\">National Cyber Crime Reporting Portal</a> or call the national cyber helpline at <strong>1930</strong>.</p>\n\n<h2>6. Reporting Issues &amp; Grievance Contact</h2>\n<p>To flag a broken link, an unsafe app, or an error on AllYonoGame, use our <a href=\"/report-removal\">Report &amp; Removal</a> page, reach out via <a href=\"/contact\">Contact</a>, or write directly to our Grievance Officer. For how we handle visitor data, see our <a href=\"/privacy\">Privacy Policy</a>.</p>\n<address>\n  <strong>Rahul Khan</strong> — Grievance Officer, AllYonoGame<br>\n  Email: <a href=\"mailto:rahulkhan@alyonogame.com\">rahulkhan@alyonogame.com</a>\n</address>\n",
  "ticker_text": "",
  "animations_enabled": true,
  "categories": [
    "All Apps",
    "Yono Slots",
    "Yono Cards"
  ],
  "category_metadata": {},
  "banners": [],
  "quick_links": [],
  "website_faqs": [],
  "developers": [],
  "responsibility_meta_description": "Read AllYonoGame's guide to responsible mobile gaming, screen time limits, device safety, parental controls, and official support helplines in India.\n",
  "report_removal_meta_title": "Report & Removal Policy",
  "terms_meta_title": "Privacy Policy",
  "disclaimer_meta_title": "Disclaimer & Editorial Notice",
  "terms_meta_description": "Learn how AllYonoGame handles basic browsing data, Cloudflare security logs, and your privacy rights under India's DPDP Act, 2023.",
  "ethics_meta_description": "Review AllYonoGame's editorial ethics, mobile gaming safety guidelines, parental controls, and official support helplines in India.",
  "about_meta_title": "About Us",
  "notice_meta_title": "Legal Notice",
  "important_notice": "Effective Date: 12 December 2026\nThis page outlines the key legal, operational, and safety disclosures for AllYonoGame (alyonogame.com), an independent mobile game directory built to help visitors find and verify details on all kinds of Yono games in one place.\n1. Core Operational Disclosures\n * No Affiliation With State Bank of India (SBI): AllYonoGame is an entirely independent information directory. We have zero connection, partnership, or affiliation with State Bank of India (SBI), the official YONO SBI banking application, or any bank or financial institution. The term \"Yono\" is used here solely in its common search sense to identify a category of mobile games.\n * Informational Directory Only (No Real-Money Operations): We list free-to-play mobile games where virtual coins, chips, or points stay inside the app and hold no cash value. AllYonoGame does not operate gambling services, process deposits, or endorse apps offering real-money betting or cash withdrawals.\n * Zero APK or File Hosting: We do not host, store, modify, or mirror APK files or installation packages on our servers. Outbound links point strictly to official app stores (such as Google Play or the Apple App Store) or verified publisher websites.\n * Intermediary Status: To the extent applicable under Section 79 of the Information Technology Act, 2000 and the IT (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021, AllYonoGame operates strictly as an informational directory and intermediary.\n2. Beware of Impersonators & Fake Support\nAllYonoGame does not run Telegram channels, WhatsApp groups, or social media support desks asking users for money, login details, or OTPs. If any app, website, or individual claims to represent AllYonoGame, promises guaranteed game winnings, or asks for a fee to unlock payouts, treat it as a scam and report it immediately.\n3. Related Policies & Operational Updates\nMajor changes to our directory standards, technical setup, or safety alerts regarding compromised external domains are posted here. For full details on how we operate, review our About Us, Terms of Service, Privacy Policy, Disclaimer, and Ethics Policy pages.\n4. Reporting Violations & Grievance Contact\nIf you spot an app misrepresenting AllYonoGame, a broken or hijacked link, or a listing that violates our rules, flag it through our Report & Removal page, message us via Contact, or write directly to our Grievance Officer:\nRahul Khan — Grievance Officer, AllYonoGame\nEmail: rahulkhan@alyonogame.com\nWe acknowledge formal notices within 24 hours and resolve them within 15 days.\n",
  "about_content": "<article class=\"privacy-policy\">\n\n  <header>\n    <h1>Privacy Policy</h1>\n    <p><strong>Effective Date:</strong> 12 December 2026</p>\n    <p><strong>AllYonoGame</strong> (alyonogame.com) is an open, browse-only mobile game directory. You do not need an account to read reviews, check app details, or flag a listing. This policy explains what limited data is processed when you visit the site and how we handle it.</p>\n  </header>\n\n  <section>\n    <h2>1. Information We Collect—and What We Skip</h2>\n    <p>We keep data collection to the bare minimum needed to keep the site running and respond to visitors:</p>\n\n    <dl>\n      <dt><strong>Browsing &amp; Infrastructure Logs (Cloudflare)</strong></dt>\n      <dd>AllYonoGame is routed through <a href=\"https://www.cloudflare.com/\" target=\"_blank\" rel=\"noopener noreferrer\">Cloudflare</a> for content delivery and protection against automated attacks. As part of standard web traffic handling, Cloudflare may temporarily process technical signals such as your IP address, browser type, and request timestamps to filter bots and keep the site online. We do not use these logs to build personal profiles or track you across other websites.</dd>\n\n      <dt><strong>Anonymous Reports &amp; Comments</strong></dt>\n      <dd>You can submit a listing issue through our <a href=\"/report-removal\">Report / DMCA</a> page or leave feedback without creating an account or entering your name, email, or phone number. When you use these anonymous options, we receive only the message you type and do not collect personal identifiers.</dd>\n\n      <dt><strong>Direct Messages &amp; Support Emails</strong></dt>\n      <dd>If you reach out through our <a href=\"/contact\">Contact Support</a> page or email us directly, we receive your email address and whatever details you choose to include. We use that information strictly to reply to your inquiry, verify a correction, or process a legal request. Please avoid sending sensitive personal documents (such as bank details or government IDs) in your message.</dd>\n    </dl>\n  </section>\n\n  <section>\n    <h2>2. Cookies, Security Tokens &amp; Advertising</h2>\n    <p><strong>Essential Security Cookies:</strong> Cloudflare may set a strictly necessary cookie or security token in your browser to verify that you are a real visitor rather than an automated script. You can clear or block cookies in your browser settings at any time, though doing so may occasionally trigger a standard human-verification check.</p>\n    <p><strong>Advertising &amp; Third-Party Trackers:</strong> AllYonoGame does not currently display third-party advertisements or run cross-site ad tracking scripts. If we introduce advertising or analytics partners in the future, we will update this page to disclose those services and your opt-out choices before they take effect.</p>\n  </section>\n\n  <section>\n    <h2>3. Data Retention &amp; Sharing</h2>\n    <p>We do not sell, rent, or trade visitor email addresses or messages. Support emails are kept only as long as needed to resolve your request or maintain a record of a formal takedown or dispute. We disclose information only if required by applicable Indian law, a valid court order, or a lawful government request.</p>\n  </section>\n\n  <section>\n    <h2>4. External Store &amp; Developer Links</h2>\n    <p>Verified game profiles on AllYonoGame link directly to official app stores (such as Google Play or the Apple App Store) or publisher websites. Once you leave alyonogame.com, your activity is governed by the privacy policy of that external platform, not ours. For more on how we handle outbound links, see our <a href=\"/disclaimer\">Disclaimer</a> and <a href=\"/terms\">Terms of Service</a>.</p>\n  </section>\n\n  <section>\n    <h2>5. Children's Privacy</h2>\n    <p>Because AllYonoGame does not offer user accounts or registration forms, we do not knowingly collect personal data from individuals under 18 years of age, in line with Section 9 of the Digital Personal Data Protection Act, 2023. If you are a parent or guardian and believe a minor has sent us personal contact details by email, write to us and we will delete the message promptly.</p>\n  </section>\n\n  <section>\n    <h2>6. Your Rights &amp; Grievance Officer</h2>\n    <p>Under the Information Technology Act, 2000 and the Digital Personal Data Protection Act, 2023, if you have shared personal details with us (for example, by emailing support), you have the right to request a summary of that data, ask for corrections, or request its deletion.</p>\n    <p>For privacy requests, data erasure, or formal grievances, contact our Grievance Officer:</p>\n    <p>\n      <strong>Rahul Khan</strong> — Grievance Officer, AllYonoGame<br>\n      Email: <a href=\"mailto:rahulkhan@alyonogame.com\">rahulkhan@alyonogame.com</a>\n    </p>\n    <p>We aim to acknowledge privacy inquiries within 24 hours and resolve them within 15 days.</p>\n  </section>\n\n  <section>\n    <h2>7. Changes to This Policy</h2>\n    <p>If our technical setup, hosting, or legal obligations change, we will revise this policy and update the effective date at the top of the page.</p>\n  </section>\n\n</article>\n",
  "terms_content": "<p><strong>Effective Date:</strong> 12 December 2026</p>\n\n<p>These Terms of Service govern your access to and use of <strong>AllYonoGame</strong> (<a href=\"https://alyonogame.com/\">alyonogame.com</a>). By browsing or using this directory, you agree to these terms. They serve as an electronic record under India's <a href=\"https://www.indiacode.nic.in/\" target=\"_blank\" rel=\"noopener noreferrer\">Information Technology Act, 2000</a> and the <a href=\"https://www.indiacode.nic.in/\" target=\"_blank\" rel=\"noopener noreferrer\">Indian Contract Act, 1872</a>, and do not require a physical or digital signature.</p>\n\n<p>If you disagree with any part of these terms, please discontinue use of the site. AllYonoGame is an open, browse-only directory, but visitors under 18 should consult a parent or legal guardian before visiting external app stores, installing third-party games, or contacting us.</p>\n\n<h2>1. What AllYonoGame Is &amp; How It Works</h2>\n<p>AllYonoGame is an independent mobile game directory designed to help users find, compare, and check verified details for all kinds of Yono games in one place. We publish plain-language app profiles covering how games work, publisher information, and basic requirements. For more on our mission and editorial standards, see our <a href=\"/about\">About Us</a> and <a href=\"/ethics\">Ethics Policy</a> pages.</p>\n\n<h3>Intermediary Status &amp; Zero File Hosting</h3>\n<p>We do not develop, own, operate, or manage any of the games listed in our directory. We never host, mirror, or distribute APK files or installation packages on our servers. To the extent applicable under <a href=\"https://www.indiacode.nic.in/\" target=\"_blank\" rel=\"noopener noreferrer\">Section 79 of the Information Technology Act, 2000</a> and the <a href=\"https://www.meity.gov.in/\" target=\"_blank\" rel=\"noopener noreferrer\">Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021</a>, AllYonoGame operates strictly as an informational directory and intermediary. Additional operational disclosures are available on our <a href=\"/notice\">Site Notice</a> page.</p>\n\n<h3>No Affiliation With SBI</h3>\n<p>AllYonoGame is completely independent. We have no affiliation, partnership, or connection with <a href=\"https://sbi.co.in/\" target=\"_blank\" rel=\"noopener noreferrer\">State Bank of India (SBI)</a>, the YONO SBI banking application, or any bank or financial institution.</p>\n\n<h2>2. Intellectual Property &amp; Fair Use</h2>\n<p>We respect intellectual property rights and expect all visitors to do the same.</p>\n\n<h3>AllYonoGame Original Content</h3>\n<p>All original descriptions, reviews, directory structure, and written guides published on AllYonoGame are our intellectual property and are protected under the <a href=\"https://copyright.gov.in/\" target=\"_blank\" rel=\"noopener noreferrer\">Indian Copyright Act, 1957</a>. You may read our pages and share links for personal, non-commercial use, but you may not copy, scrape, or republish our content or layout without written permission.</p>\n\n<h3>Third-Party Game Names &amp; Trademarks</h3>\n<p>All game titles, developer names, brand marks, and app icons displayed on AllYonoGame belong to their respective owners. We use them strictly to identify and review listed apps under nominative fair use (<a href=\"https://ipindia.gov.in/\" target=\"_blank\" rel=\"noopener noreferrer\">Section 30 of the Trade Marks Act, 1999</a>) and fair dealing for review and public information (<a href=\"https://copyright.gov.in/\" target=\"_blank\" rel=\"noopener noreferrer\">Section 52 of the Indian Copyright Act, 1957</a>).</p>\n\n<h2>3. Acceptable Use of the Directory</h2>\n<p>To keep AllYonoGame fast, reliable, and free for everyone, you agree not to misuse the platform:</p>\n<ul>\n  <li><strong>No Automated Scraping:</strong> Do not use bots, crawlers, or automated scripts to harvest our listings, text, or database without written consent.</li>\n  <li><strong>No Content Cloning:</strong> Do not copy our game profiles or guides to repost on other websites, blogs, Telegram channels, or social media pages.</li>\n  <li><strong>No Security Interference:</strong> Do not attempt to bypass our security infrastructure (<a href=\"https://www.cloudflare.com/\" target=\"_blank\" rel=\"noopener noreferrer\">Cloudflare</a>), probe our servers, overload traffic, or inject malicious code.</li>\n  <li><strong>No Abusive Reports:</strong> Do not submit false copyright claims, dishonest competitor takedowns, or spam through our <a href=\"/report-removal\">Report &amp; Removal</a> page or <a href=\"/contact\">Contact</a> channels.</li>\n</ul>\n\n<h2>4. External Links &amp; Third-Party Platforms</h2>\n<p>Verified game listings on AllYonoGame link directly to official app stores (such as <a href=\"https://play.google.com/\" target=\"_blank\" rel=\"noopener noreferrer\">Google Play</a> or the <a href=\"https://www.apple.com/in/app-store/\" target=\"_blank\" rel=\"noopener noreferrer\">Apple App Store</a>) or official publisher websites.</p>\n<p>Once you click an outbound link and leave <code>alyonogame.com</code>, your activity is governed solely by that external platform's terms and privacy policy. We do not control third-party apps or websites, and choosing to download, install, or spend money inside any external game is entirely at your own risk. For how we handle technical data while you are on our site, read our <a href=\"/privacy\">Privacy Policy</a>.</p>\n\n<h2>5. No Warranties (\"As Is\")</h2>\n<p>AllYonoGame and all information, listings, and outbound links on it are provided on an <strong>\"as is\"</strong> and <strong>\"as available\"</strong> basis without warranties of any kind. Please review our <a href=\"/disclaimer\">Disclaimer</a> for full details.</p>\n<p>Game developers frequently update their apps, change ownership, modify rules, or alter monetization without notifying directories. Listings reflect publicly available information on the date they were last reviewed and are not a guarantee that an app is bug-free, continuously available, or suitable for your device.</p>\n\n<h2>6. Limitation of Liability</h2>\n<p>To the maximum extent permitted by Indian law, AllYonoGame and its administration are not liable for any direct, indirect, or incidental losses arising from your use of this directory or any third-party game listed here. Specifically, we are not responsible for:</p>\n<ul>\n  <li>Money spent on in-app purchases, virtual items, or subscriptions inside any third-party game.</li>\n  <li>Suspended player accounts, lost game progress, or disputes with a game publisher.</li>\n  <li>Malware, data loss, or device issues caused by files downloaded from external websites.</li>\n  <li>Temporary site downtime, broken external links, or technical errors.</li>\n</ul>\n\n<h2>7. Reports, Removals &amp; Updates to These Terms</h2>\n<p>If a visitor or rights holder reports that a listed app has changed its link, violated platform rules, or infringed intellectual property, we review and update or remove the listing under our <a href=\"/report-removal\">Report &amp; Removal</a> process. We reserve the right to edit, update, or remove any listing at any time.</p>\n<p>When we revise these Terms of Service, we post the updated version here and change the effective date at the top. Major operational changes are also shared on our <a href=\"/notice\">Site Notice</a> page. Continuing to use AllYonoGame after an update means you accept the revised terms.</p>\n\n<h2>8. Governing Law &amp; Grievance Officer</h2>\n<p>These Terms of Service are governed by the laws of the Republic of India. If any single clause is found invalid or unenforceable by a court, the remaining sections remain in full effect.</p>\n\n<h3>Grievance Officer Contact</h3>\n<p>For questions about these terms, formal legal notices, or grievances regarding AllYonoGame, contact our designated Grievance Officer:</p>\n<address>\n  <strong>Rahul Khan</strong> — Grievance Officer, AllYonoGame<br>\n  Email: <a href=\"mailto:rahulkhan@alyonogame.com\">rahulkhan@alyonogame.com</a>\n</address>\n<p>We acknowledge formal notices within <strong>24 hours</strong> and resolve them within <strong>15 days</strong>.</p>\n",
  "ethics_meta_title": "Ethics & Safety Policy",
  "ethics_heading": "Ethics & Safety Policy | AllYonoGame",
  "seo_title": "AllYonoGame — Verified Yono Mobile Games Directory",
  "gemini_model": "gemini-2.5-flash",
  "seo_keywords": "AllYonoGame, all yono games, yono games list, yono mobile games, yono games directory, new yono apps, yono game details, yono game reviews, yono apps catalog, verified yono games",
  "disclaimer_heading": "Disclaimer | AllYonoGame",
  "contact_meta_title": "Contact Us",
  "social_links": {
    "youtube": "",
    "linkedin": "",
    "twitter": "",
    "instagram": "",
    "facebook": ""
  },
  "last_updated": "2026-12-12T17:25:22.161Z",
  "hero_title_style": "modern",
  "privacy_meta_description": "Learn how AllYonoGame handles basic browsing data, Cloudflare security logs, and your privacy rights under India's DPDP Act, 2023.",
  "cloudinary_upload_preset": "uploads",
  "hero_title_color": "classic-dark",
  "disclaimer_meta_description": "Official disclaimer for AllYonoGame. Understand our independent status, review accuracy limits, and separation from SBI and third-party game makers.",
  "privacy_content": "<p><strong>Effective Date:</strong> 12 December 2026</p>\n\n<p><strong>AllYonoGame</strong> (<a href=\"https://alyonogame.com/\">alyonogame.com</a>) is an independent, browse-only mobile game directory where you can find, compare, and verify details for all kinds of Yono games in one place. You do not need to create an account, sign in, or share personal details to browse listings, read guides, or check app information.</p>\n\n<p>We do not run third-party advertising trackers, build personal visitor profiles, or sell user data. This page explains the limited technical data processed when you visit the site or contact us, how we protect it, and what rights you have under Indian law.</p>\n\n<h2>1. Site Administration &amp; Legal Compliance</h2>\n<p>AllYonoGame is managed by its editorial and technical administration, which acts as the Data Fiduciary for any personal information voluntarily shared with us. We maintain this Privacy Policy in accordance with India's <a href=\"https://www.meity.gov.in/\" target=\"_blank\" rel=\"noopener noreferrer\">Digital Personal Data Protection Act, 2023 (DPDP Act)</a> and the <a href=\"https://www.indiacode.nic.in/\" target=\"_blank\" rel=\"noopener noreferrer\">Information Technology Act, 2000</a>. You can read more about how we operate on our <a href=\"/about\">About Us</a> and <a href=\"/ethics\">Ethics Policy</a> pages.</p>\n\n<h2>2. Technical Data Processed When You Browse</h2>\n<p>We restrict technical data processing to the bare minimum required to keep the directory fast, online, and secure.</p>\n\n<h3>Edge Routing &amp; Server Logs (Cloudflare)</h3>\n<p>AllYonoGame is routed through <a href=\"https://www.cloudflare.com/privacypolicy/\" target=\"_blank\" rel=\"noopener noreferrer\">Cloudflare</a> for content delivery and protection against automated attacks. As part of standard web traffic handling, basic connection details pass through our security and hosting infrastructure—including your IP address, browser type, device operating system, referring URL, and request timestamp.</p>\n<ul>\n  <li><strong>Page Delivery:</strong> Loading the requested Yono game listing or directory page cleanly on your device.</li>\n  <li><strong>Security &amp; Abuse Prevention:</strong> Filtering automated scrapers, spam floods, and denial-of-service traffic.</li>\n  <li><strong>Aggregated Traffic Totals:</strong> Measuring overall page views (such as which listings are read most) in combined counts that never identify individual visitors.</li>\n</ul>\n<p>Because our edge network operates globally, basic connection logs may be processed on servers inside or outside India under strict security controls. We never use server logs to identify you personally or track your browsing across other websites.</p>\n\n<h2>3. Cookies &amp; Local Browser Storage</h2>\n<p>AllYonoGame does not use behavioral advertising cookies or cross-site tracking pixels.</p>\n<ul>\n  <li><strong>Essential Security Tokens:</strong> Cloudflare may set a strictly necessary security cookie or verification token in your browser to confirm you are a human visitor rather than an automated script.</li>\n  <li><strong>Basic Site Preferences:</strong> The site may use local browser storage on your device to remember simple interface choices (such as dismissing an announcement banner).</li>\n</ul>\n<p>You can block or clear cookies and site storage anytime through your browser settings (Chrome, Safari, Firefox, or Brave). The directory will continue to work, though blocking security tokens may occasionally trigger a standard human-verification check.</p>\n\n<h2>4. External App Stores, Media &amp; Outbound Links</h2>\n<p>AllYonoGame is an informational directory. We do not host APK files on our own servers, nor do we own or operate any of the games listed. For full details on how we review and link to apps, see our <a href=\"/disclaimer\">Disclaimer</a> and <a href=\"/terms\">Terms of Service</a>.</p>\n\n<h3>Remote App Icons &amp; Screenshots</h3>\n<p>Some app icons or preview images displayed on game profiles load directly from official app stores or verified publisher servers. When your browser requests an externally hosted image, that third-party server receives your IP address and standard browser headers under its own privacy policy.</p>\n\n<h3>Leaving AllYonoGame</h3>\n<p>Verified game listings link directly to official app stores (such as <a href=\"https://play.google.com/\" target=\"_blank\" rel=\"noopener noreferrer\">Google Play</a> or the <a href=\"https://www.apple.com/in/app-store/\" target=\"_blank\" rel=\"noopener noreferrer\">Apple App Store</a>) or official publisher websites. Once you click an outbound link and leave <code>alyonogame.com</code>, your activity is governed exclusively by that external platform's privacy policy.</p>\n<p>Third-party Yono apps often request phone numbers, device permissions, or payment details after installation. AllYonoGame does not collect, process, or have access to any account, gameplay, or financial information you provide inside external apps.</p>\n\n<h2>5. Reports, Feedback &amp; Direct Support</h2>\n<p>You can flag broken links, outdated app details, or suspicious listings through our <a href=\"/report-removal\">Report &amp; Removal</a> page without creating an account or entering your name, email, or phone number.</p>\n\n<p>If you choose to include an email address in a report or message us through our <a href=\"/contact\">Contact</a> page, we receive your email address and any details or supporting files you include. We handle direct communications under four strict rules:</p>\n<ul>\n  <li><strong>Purpose Limitation:</strong> Used solely to verify your report, update directory listings, or process valid copyright, trademark, or legal takedown requests.</li>\n  <li><strong>No Commercial Sharing:</strong> We never sell, rent, or trade visitor email addresses or messages to marketers, ad networks, or game publishers.</li>\n  <li><strong>Protecting Your Identity:</strong> If we contact a developer regarding a reported bug or policy issue, we share only the substance of the issue—never your name or email address, unless disclosure is required by Indian law or a valid court or government order.</li>\n  <li><strong>Minimal Retention:</strong> Please avoid sending sensitive personal documents (such as bank account numbers, UPI IDs, or government IDs) in support messages. Emails are kept only as long as necessary to resolve your inquiry or maintain a required legal record of a formal dispute.</li>\n</ul>\n\n<h2>6. Children's Privacy</h2>\n<p>Because AllYonoGame does not offer user accounts, sign-up forms, or behavioral tracking, we do not knowingly collect personal data from individuals under 18 years of age, in line with Section 9 of the Digital Personal Data Protection Act, 2023.</p>\n<p>Visitors under 18 should not submit personal contact details through our forms or email. If a parent or guardian believes a minor has sent us personal information, please write to our Grievance Officer and we will delete the record promptly.</p>\n\n<h2>7. Your Rights &amp; Grievance Officer</h2>\n<p>Under the Digital Personal Data Protection Act, 2023, if you have shared personal details with AllYonoGame (for example, by emailing support), you have the right to:</p>\n<ul>\n  <li>Request a summary of any personal data we hold about you and how it has been processed.</li>\n  <li>Request correction or updating of inaccurate details.</li>\n  <li>Withdraw consent and request erasure of your email address and messages, unless retention is legally required for a formal dispute record.</li>\n  <li>Register a grievance with us, and if it remains unresolved, escalate the matter to the <strong>Data Protection Board of India</strong>.</li>\n</ul>\n\n<h3>Grievance Officer Contact</h3>\n<p>For privacy inquiries, data erasure requests, or formal grievances regarding AllYonoGame, contact:</p>\n<address>\n  <strong>Rahul Khan</strong> — Grievance Officer, AllYonoGame<br>\n  Email: <a href=\"mailto:rahulkhan@alyonogame.com\">rahulkhan@alyonogame.com</a>\n</address>\n<p>We acknowledge privacy inquiries within <strong>24 hours</strong> and resolve them within <strong>15 days</strong>.</p>\n\n<h2>8. Changes to This Policy</h2>\n<p>If our technical setup, hosting infrastructure, or Indian privacy regulations change, we will revise this page and update the effective date at the top. Major operational updates are also published on our <a href=\"/notice\">Site Notices</a> page.</p>\n",
  "report_removal_content": "<p><strong>Effective Date:</strong> 12 December 2026</p>\n\n<p>Game developers update their apps, switch domains, and pull listings from app stores without warning. Because <strong>AllYonoGame</strong> (<a href=\"https://alyonogame.com/\">alyonogame.com</a>) is an independent directory covering all kinds of Yono games rather than a game publisher, a quick report from a visitor or rights holder is often the first alert we get when an external link breaks or an app changes for the worse.</p>\n\n<p>This page explains how to flag a problem, what we remove, and how fast we act. Our review and takedown process follows <a href=\"https://www.indiacode.nic.in/\" target=\"_blank\" rel=\"noopener noreferrer\">Section 79 of the Information Technology Act, 2000</a> and Rule 3(2) of the <a href=\"https://www.meity.gov.in/\" target=\"_blank\" rel=\"noopener noreferrer\">Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021</a>.</p>\n\n<h2>1. How to Flag a Listing</h2>\n<p>You do not need an account or login to report an issue. Choose whichever option fits your situation:</p>\n<ul>\n  <li><strong>Quick reports &amp; broken links:</strong> Send the exact listing URL and a short note through our <a href=\"/contact\">Contact</a> page. You do not have to share your name or phone number for general reports.</li>\n  <li><strong>Legal, copyright, or evidence-heavy notices:</strong> If you need to attach screenshots, trademark certificates, or a formal takedown letter, email our Grievance Officer directly at <a href=\"mailto:rahulkhan@alyonogame.com\">rahulkhan@alyonogame.com</a>.</li>\n</ul>\n<p>If you include an email address, we use it strictly to follow up on your report—never for marketing and never shared with game developers. Details are in our <a href=\"/privacy\">Privacy Policy</a>.</p>\n\n<h2>2. What You Can Report</h2>\n<p>We review and act on five types of issues:</p>\n<ol>\n  <li><strong>Hijacked, broken, or clone links:</strong> An outbound link no longer opens the official store page or verified publisher site, triggers an unexpected file download, or redirects to a look-alike scam domain.</li>\n  <li><strong>Malware or deceptive behavior:</strong> A linked app or website requests unrelated permissions (like SMS or call logs), attempts to harvest login or UPI details, or demands upfront fees to unlock rewards.</li>\n  <li><strong>Policy &amp; real-money violations:</strong> A listed game has been modified to introduce unauthorized real-money gambling or violates the standards set out in our <a href=\"/ethics\">Ethics Policy</a>.</li>\n  <li><strong>Outdated or wrong details:</strong> The publisher name, app status, or version information is inaccurate, or the game has been permanently removed from official stores.</li>\n  <li><strong>Copyright or trademark objections:</strong> Text, icons, or brand marks on a page infringe rights protected under the <a href=\"https://copyright.gov.in/\" target=\"_blank\" rel=\"noopener noreferrer\">Copyright Act, 1957</a> or the <a href=\"https://ipindia.gov.in/\" target=\"_blank\" rel=\"noopener noreferrer\">Trade Marks Act, 1999</a>.</li>\n</ol>\n\n<h2>3. Our \"Link-First\" Safety Approach</h2>\n<p>When someone reports a security risk, malware, or a hijacked redirect, waiting days for a full review puts other visitors at risk. Instead, we act in stages:</p>\n<p>First, we <strong>disable the outbound link immediately</strong>—usually within a few hours—so no one else clicks through while we check the claim. Next, we manually inspect the official <a href=\"https://play.google.com/\" target=\"_blank\" rel=\"noopener noreferrer\">Google Play</a> or <a href=\"https://www.apple.com/in/app-store/\" target=\"_blank\" rel=\"noopener noreferrer\">Apple App Store</a> listing and publisher records to see what actually changed.</p>\n<p>If the report turns out to be a mistake and the official source is verified clean, we restore the link. If the issue is confirmed, the link stays down permanently and the listing is corrected or removed. In cases where a previously listed domain turns malicious or scam-oriented, we may leave a clear warning on the page or post an alert on our <a href=\"/notice\">Site Notice</a> page so returning visitors know to avoid it.</p>\n\n<h2>4. Response Timelines</h2>\n<ul>\n  <li><strong>Acknowledgment:</strong> Within <strong>24 hours</strong> of receiving your message.</li>\n  <li><strong>Urgent link quarantine:</strong> Within <strong>24 hours</strong> (often sooner) for confirmed malware, clone redirects, or severe safety risks.</li>\n  <li><strong>Final resolution:</strong> Within <strong>15 days</strong>, including a clear outcome or correction.</li>\n</ul>\n\n<h2>5. Verification for Developers &amp; Rights Holders</h2>\n<p>In the mobile gaming space, competitors sometimes file fake takedown notices to knock rival games off directories. To keep listings fair and accurate, formal copyright, trademark, or developer removal requests must include:</p>\n<ul>\n  <li>The exact <code>alyonogame.com</code> URL(s) involved.</li>\n  <li>A clear explanation of what is inaccurate or infringing.</li>\n  <li>Verifiable proof of ownership or authority (such as a trademark registration number, an email from the official publisher domain, or a signed company authorization).</li>\n  <li>A good-faith statement confirming that the details in your notice are accurate.</li>\n</ul>\n<p>Unverified requests from third-party accounts without proof of authority may be declined. For how we use game titles and icons for identification and review, see our <a href=\"/terms\">Terms of Service</a> and <a href=\"/disclaimer\">Disclaimer</a>.</p>\n\n<h2>6. What AllYonoGame Cannot Do</h2>\n<p>AllYonoGame is a browse-only information directory—we do not host APK files, run game servers, manage player accounts, or handle payments. Because of this, we cannot unlock banned accounts, reverse in-app purchases, or recover money lost inside a third-party app.</p>\n<p>If you have been cheated by a fake app, phishing link, or fraudulent payment demand, file a complaint immediately on the <a href=\"https://cybercrime.gov.in/\" target=\"_blank\" rel=\"noopener noreferrer\">National Cyber Crime Reporting Portal</a> or call the national cyber fraud helpline at <strong>1930</strong> alongside notifying us.</p>\n\n<h2>7. Grievance Officer</h2>\n<p>Under the Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021, formal takedown notices and grievances for AllYonoGame are handled by:</p>\n<address>\n  <strong>Rahul Khan</strong> — Grievance Officer, AllYonoGame<br>\n  Email: <a href=\"mailto:rahulkhan@alyonogame.com\">rahulkhan@alyonogame.com</a>\n</address>\n",
  "privacy_meta_title": "Privacy Policy",
  "responsibility_content": "<p><strong>Effective Date:</strong> 12 December 2026</p>\n\n<p><strong>AllYonoGame</strong> (<a href=\"https://alyonogame.com/\">alyonogame.com</a>) exists to give players a straightforward directory to find and check details on all kinds of Yono games without wading through spam links or misleading claims. Because the mobile gaming space is crowded with clone apps, aggressive ads, and fake download sites, this page lays out two things clearly: the ethical rules we hold ourselves to when listing an app, and practical safety habits for anyone playing on a phone.</p>\n\n<h2>1. Our Editorial Ethics</h2>\n<p>A directory is only useful if you can trust what is on the page. Every listing on AllYonoGame follows four non-negotiable rules:</p>\n<ul>\n  <li><strong>No paid rankings or hidden promotions:</strong> Game developers cannot pay to buy a higher placement, a positive review, or a verified status on this site.</li>\n  <li><strong>No \"winning tricks\" or false promises:</strong> We never publish guides claiming guaranteed wins, hack tools, or secret formulas. Mobile games run on their own server rules and random mechanics.</li>\n  <li><strong>Zero APK hosting:</strong> We do not upload, modify, or mirror installation files. Listings point to official app stores or verified publisher pages, as detailed in our <a href=\"/disclaimer\">Disclaimer</a> and <a href=\"/terms\">Terms of Service</a>.</li>\n  <li><strong>Clear separation from banking apps:</strong> AllYonoGame is strictly a mobile game directory. We have no connection to State Bank of India (SBI) or the YONO SBI banking app, and we never list banking utilities alongside games.</li>\n</ul>\n\n<h2>2. Keeping Screen Time in Check</h2>\n<p>Most people open a casual card or arcade game to kill ten minutes while commuting or relaxing after work. The problem is that many mobile games use daily login streaks, countdown timers, and push notifications to pull you back in.</p>\n<p>If a quick break starts turning into hours, simple boundaries work better than willpower. Decide how long you want to play before opening the app, turn off non-essential game notifications in your phone settings, and avoid playing in bed right before sleep. If a game starts cutting into your studies, work, meals, or sleep, take a few days off.</p>\n\n<h2>3. Virtual Coins &amp; In-App Spending</h2>\n<p>Free-to-play games make money through ads and small in-app purchases like coin packs, extra lives, or custom tables. Because each purchase looks small on its own, it is easy to lose track of the total.</p>\n<p>Before spending anything inside a game, set a hard monthly limit and turn on password or fingerprint verification for every transaction in your <a href=\"https://play.google.com/\" target=\"_blank\" rel=\"noopener noreferrer\">Google Play</a> or <a href=\"https://www.apple.com/in/app-store/\" target=\"_blank\" rel=\"noopener noreferrer\">Apple App Store</a> settings. Keep in mind that virtual chips, coins, or scores won inside a free game have zero cash value and cannot be withdrawn.</p>\n\n<h2>4. Spotting Scams, Fake APKs &amp; Unsafe Permissions</h2>\n<p>Popular Yono titles are a frequent target for scam websites, WhatsApp forwards, and short-form videos promoting \"modded APKs\" or \"unlimited coin\" files. Installing modified files outside official stores is one of the fastest ways to end up with spyware or stolen account data.</p>\n<p>Protect your phone and finances with three basic checks:</p>\n<ul>\n  <li><strong>Check app permissions before installing:</strong> A card, board, or puzzle game does not need access to your SMS inbox, call logs, or contact list. If an app asks for unrelated permissions, do not install it.</li>\n  <li><strong>Ignore Telegram and WhatsApp \"support agents\":</strong> Official game support will never message you on chat apps asking for your UPI PIN, bank details, card CVV, or SMS OTPs.</li>\n  <li><strong>Walk away from upfront withdrawal fees:</strong> If any app or website claims you have won a prize but asks you to pay a \"processing fee\" or deposit money to unlock it, close it immediately.</li>\n</ul>\n<p>If you notice a listing on AllYonoGame whose external link has changed, broken, or started redirecting to something suspicious, flag it on our <a href=\"/report-removal\">Report &amp; Removal</a> page so we can review and remove it.</p>\n\n<h2>5. Shared Phones &amp; Protecting Younger Players</h2>\n<p>In many households, children use a parent's or older sibling's phone to play games. Setting up <strong>Google Family Link</strong> (Android) or <strong>Apple Screen Time</strong> (iOS) lets you put a daily time cap on games and require approval before anything new is downloaded.</p>\n<p>Make sure UPI apps, banking apps, and saved cards stay locked behind a separate PIN that kids do not know. It is also worth checking whether a game has open multiplayer chat rooms before handing over the phone, and showing younger players how to spot pop-up ad banners so they do not tap them by mistake.</p>\n\n<h2>6. Free &amp; Confidential Support in India</h2>\n<p>If gaming stops feeling like a break and starts causing stress, sleep loss, or financial strain, talking to a professional helps. Free, confidential support is available across India:</p>\n<ul>\n  <li><strong>Tele-MANAS:</strong> Call <strong>14416</strong> or <strong>1800-891-4416</strong> (24/7 government helpline by the Ministry of Health and Family Welfare, available in multiple Indian languages). Visit the <a href=\"https://telemanas.mohfw.gov.in/\" target=\"_blank\" rel=\"noopener noreferrer\">Tele-MANAS Portal</a> for details.</li>\n  <li><strong>KIRAN Mental Health Helpline:</strong> Call <strong>1800-599-0019</strong> for 24/7 psychological support.</li>\n  <li><strong>NIMHANS SHUT Clinic (Bengaluru):</strong> Offers dedicated guidance for technology and gaming overuse. Learn more on the <a href=\"https://nimhans.ac.in/\" target=\"_blank\" rel=\"noopener noreferrer\">NIMHANS Official Website</a>.</li>\n</ul>\n\n<h3>Reporting Cyber Fraud</h3>\n<p>If you or someone you know has lost money to a fake app, phishing link, or online scam, report it immediately on the <a href=\"https://cybercrime.gov.in/\" target=\"_blank\" rel=\"noopener noreferrer\">National Cyber Crime Reporting Portal</a> or call the national helpline at <strong>1930</strong>.</p>\n\n<h2>7. Contact &amp; Accountability</h2>\n<p>AllYonoGame is an independent information directory—we do not operate the games listed here, so we cannot access player accounts, reverse in-app purchases, or settle disputes with game publishers. For how we handle visitor data, see our <a href=\"/privacy\">Privacy Policy</a>, or learn more about our directory on our <a href=\"/about\">About Us</a> page.</p>\n<p>To report an unsafe listing or raise an ethical concern, use our <a href=\"/report-removal\">Report &amp; Removal</a> page, message us via <a href=\"/contact\">Contact</a>, or write to our Grievance Officer:</p>\n<address>\n  <strong>Rahul Khan</strong> — Grievance Officer, AllYonoGame<br>\n  Email: <a href=\"mailto:rahulkhan@alyonogame.com\">rahulkhan@alyonogame.com</a>\n</address>\n",
  "hero_title_visible": true,
  "canonical_domain": "https://alyonogame.com/",
  "cloudinary_cloud_name": "dbbsc0dr",
  "notice_meta_description": "Official legal notice for AllYonoGame. Review our intermediary status under Indian law, trademark fair use disclosures, and Grievance Officer details.\n",
  "contact_meta_description": "Contact the AllYonoGame team for directory feedback, listing updates, or formal inquiries via our Grievance Officer. Fast 24-hour acknowledgment.\n",
  "important_notice_heading": "Important Notice | AllYonoGame",
  "about_meta_description": "Learn about AllYonoGame—an independent, browse-only directory built to provide clear, verified profiles for all kinds of Yono mobile games.",
  "responsibility_meta_title": "Responsible Gaming & Safety",
  "hero_title_animation": "fade-in",
  "report_removal_meta_description": "Flag outdated game details, safety issues, or copyright claims on AllYonoGame. View our review timelines and Grievance Officer contact details.",
  "ga_tracking_id": "",
  "secure_index_title": "",
  "videos_meta_title": "",
  "hero_title_text": "",
  "portal_heading": "",
  "faq_meta_title": "",
  "new_apps_meta_description": "",
  "categories_meta_title": "",
  "new_apps_meta_title": "",
  "developers_meta_description": "",
  "secure_index_subtitle": "",
  "hero_title_subtitle": "",
  "videos_meta_description": "",
  "news_meta_description": "",
  "categories_meta_description": "",
  "trending_searches": "",
  "developers_meta_title": "",
  "faq_meta_description": "",
  "news_meta_title": ""
};

export const saveMockSettings = (settings: any) => {
  try {
    localStorage.setItem('store_settings', JSON.stringify(settings));
  } catch (e) {
    console.warn('saveMockSettings storage failed:', e);
  }
  Object.assign(mockSettings, settings);
};

export const mockNews: any[] = [];

export const saveMockNews = (newsList: any[]) => {
  try {
    localStorage.setItem('store_news', JSON.stringify(newsList));
  } catch (e) {
    console.warn('saveMockNews storage failed:', e);
  }
  mockNews.splice(0, mockNews.length, ...newsList);
};

export const mockVideos: any[] = [];

export const saveMockVideos = (videos: VideoItem[]) => {
  try {
    localStorage.setItem('store_videos', JSON.stringify(videos));
  } catch (e) {
    console.warn('saveMockVideos storage failed:', e);
  }
  mockVideos.splice(0, mockVideos.length, ...videos);
};
