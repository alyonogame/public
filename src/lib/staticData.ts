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
    "meta_description": "Spin dost is a two-player co-op puzzle game. Each of you sees only half the board, so you have to talk it through to unlock every scene together.",
    "publish_date": "",
    "canonical_url": "/app/spin-dost",
    "icon_url": "https://res.cloudinary.com/veqj16xh/image/upload/v1795951999/rummydex_uploads/jv3vghxef3cyujerq9af.webp",
    "screenshots_json": "[]",
    "custom_admin_box_heading": "",
    "seo_description": "Spin dost is a two-player co-op puzzle game. Each of you sees only half the board, so you have to talk it through to unlock every scene together.",
    "is_new": false,
    "custom_admin_box_html": "",
    "video_url": "",
    "release_notes": "",
    "features_html": "",
    "seo_keywords": "",
    "screenshots": [],
    "safety_status": "Verified",
    "meta_title": "Spin Dost app (2026) new latest download",
    "name": "SPIN DOST",
    "serial_number": 1,
    "yellow_box_msg": "Co-op rooms need an internet connection for both players. If either of you drops, the board pauses until you're both back online.",
    "developer": " Two Halves Studio",
    "red_box_msg": "Only share your friend code with someone you trust. If it gets shared too widely, the room owner can reset it and get a new one.",
    "version": "1.09.3",
    "slug": "spin-dost",
    "is_coming_soon": false,
    "description_html": "<h2>SpinDost: A Co-op Puzzle Game for Two Friends</h2>\n\n<p>SpinDost is a puzzle game for two people playing together. The board is split down the middle and each of you sees only your own half. You turn your pieces with your wheel, your friend turns theirs, and a scene unlocks once the two halves line up. Everything you earn is virtual and stays inside the app.</p>\n\n<p>The name comes from <em>dost</em>, the Hindi word for friend.</p>\n\n<p><em>Last updated December 12, 2026.</em></p>\n\n<h2>How the Game Works</h2>\n<p>In most puzzle games you can see the whole board. Here you can't, and neither can your friend. You solve it by describing what's in front of you and listening to what they describe back. It's a <a href=\"https://en.wikipedia.org/wiki/Cooperative_gameplay\" target=\"_blank\" rel=\"noopener noreferrer\">cooperative game</a>, so you both finish or neither of you does.</p>\n<p>If you've played <a href=\"https://keeptalkinggame.com/\" target=\"_blank\" rel=\"noopener noreferrer\">Keep Talking and Nobody Explodes</a>, the feeling is similar: one of you has information the other doesn't.</p>\n\n<h2>Starting a Game With a Friend</h2>\n<ol>\n  <li>Open a room and share the short friend code.</li>\n  <li>Your friend types in the code and joins.</li>\n  <li>You both see the same board with a line down the middle, but only your own side.</li>\n  <li>Describe what you see, agree on a plan, and spin your wheels.</li>\n  <li>When the halves match, you both confirm and the scene unlocks.</li>\n</ol>\n\n<h2>What Playing Sounds Like</h2>\n<p>Say there's a piece on the center line. You might say, \"Mine is a blue triangle pointing to the top right. What's yours?\" Your friend looks and says, \"Orange triangle, pointing down.\" So those two don't match yet. Your friend spins once, tells you what changed, and you check again.</p>\n<p>That's most of the game. Pieces on the center line are the ones you can both see, so start with those and work outward from there.</p>\n\n<h2>Wheels, Pieces and Matching</h2>\n<p>Each player has one wheel with eight stops. One spin moves it a single stop, and each stop turns the pieces on your side by a fixed angle. You can't move a piece any other way.</p>\n<p>You can both spin at once. The board only checks for a match when you both press Ready, so one of you can't undo the other's move without noticing. If the edges line up, the scene unlocks. If they don't, the board shows which pieces are still off and you go again.</p>\n\n<h2>Signals Instead of a Chat Box</h2>\n<p>There's no typing in a room. You get six signals: Point Left, Point Right, Hold, Ready, Spin Again and Match. Each plays a short animation on both screens, and there are a few emoji for quick reactions.</p>\n<p>Chat is left out on purpose, because it pulls people off the board. If you need to explain something, say it out loud. The signals are just for the quick stuff.</p>\n\n<h2>Agreed Edges</h2>\n<p>When you both send Match on a piece along the center line, that edge gets marked as agreed. A small shared marker appears on the line, so you can both see what's settled and what's still open.</p>\n<p>It's there for long sessions. After twenty minutes it's easy to forget which pieces you already checked, and you end up describing the same one twice. The markers keep track for you.</p>\n<p>Agreed Edges only records what you've agreed on. It doesn't suggest moves, show the answer, or change the Ready check. If you realize an edge was marked wrong, either of you can remove the marker by sending Hold on it.</p>\n\n<h2>Solo Practice</h2>\n<p>Solo Practice puts both halves of the board on one screen with a single wheel. Use it to get a feel for how pieces connect across the center line before you play with someone. After each try you can view the solution and see why it works. It works offline.</p>\n\n<h2>The Scene Album and Dost Notes</h2>\n<p>Every puzzle you solve unlocks a scene, like a rooftop at dusk, a train platform, a garden gate or a street market. They're added to your album in the order you solve them, with the name of the friend you played with.</p>\n<p>After a scene unlocks, each of you can leave a note of up to two lines on it. Only the two of you can see it, and you can delete your own whenever you want.</p>\n\n<h2>Accessibility</h2>\n<p>The two halves of the board are clearly separated, so you always know which side is yours. The wheels are large. Every pointer position has a text label as well as a color, so you never have to rely on color alone. Every signal has a visual animation, so you can play with the sound off. Motion can be reduced and text size can be increased on every screen. The <a href=\"https://www.w3.org/WAI/standards-guidelines/wcag/\" target=\"_blank\" rel=\"noopener noreferrer\">Web Content Accessibility Guidelines</a> are a good reference if you want to read more about these choices.</p>\n\n<h2>Connection and Rewards</h2>\n<p>Co-op rooms need an internet connection for both players. If a connection drops, the board pauses and picks up from the same spot once you're both back. Solo Practice and the Scene Album work offline.</p>\n<p>Scenes, emoji sets and album frames are earned by playing. They can't be bought or traded and have no value outside the app.</p>\n\n<h2>Tips for Your First Game</h2>\n<ul>\n  <li>Finish three Solo Practice layouts before you invite someone.</li>\n  <li>Agree on what Hold means before your first spin, so either of you can pause without it feeling rude.</li>\n  <li>Leave a Dost Note on your first scene.</li>\n</ul>",
    "rating": 4,
    "category": "Yono Slots, All Apps",
    "is_hot": false,
    "faqs": [
      {
        "question": "What is SpinDost?",
        "answer": "<p>SpinDost is a two-player co-op puzzle game. The board is split down the middle and each of you sees only your own half. You turn your pieces with your wheel, your friend turns theirs, and a scene unlocks when the two halves line up.</p>"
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
        "question": "Can I play SpinDost offline?",
        "answer": "<p>Solo Practice and the Scene Album work offline. Co-op rooms need an internet connection for both players. If a connection drops, the board pauses and picks up from the same spot once you are both back.</p>"
      },
      {
        "question": "Can I chat with my friend during the game?",
        "answer": "<p>There is no text chat. You use six signals (Point Left, Point Right, Hold, Ready, Spin Again and Match) and a few emoji. For anything more detailed, talk out loud or on a call.</p>"
      }
    ],
    "sync_to_public": true,
    "og_image_url": "",
    "review_count": 0,
    "created_at": "2026-12-12T03:10:39.594Z",
    "updated_at": "2026-12-12T03:11:32.502Z",
    "reviews": 0,
    "file_size": "35 MB",
    "idea_box_msg": "",
    "id": "phshl1jdg",
    "faqs_json": "[{\"question\":\"What is SpinDost?\",\"answer\":\"SpinDost is a two-player co-op puzzle game. The board is split down the middle and each of you sees only your own half. You turn your pieces with your wheel, your friend turns theirs, and a scene unlocks when the two halves line up.\"},{\"question\":\"What does the name SpinDost mean?\",\"answer\":\"\\\"Dost\\\" is the Hindi word for friend. The name fits because the game only works when two friends talk it through together.\"},{\"question\":\"Do I need a friend to play SpinDost?\",\"answer\":\"For the full puzzles, yes. They are built for two players. Solo Practice lets you learn the basics on your own first.\"},{\"question\":\"Can I play SpinDost offline?\",\"answer\":\"Solo Practice and the Scene Album work offline. Co-op rooms need an internet connection for both players. If a connection drops, the board pauses and picks up from the same spot once you are both back.\"},{\"question\":\"Can I chat with my friend during the game?\",\"answer\":\"There is no text chat. You use six signals (Point Left, Point Right, Hold, Ready, Spin Again and Match) and a few emoji. For anything more detailed, talk out loud or on a call.\"}]",
    "target_region": "",
    "seo_title": "Spin Dost app (2026) new latest download",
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
  "meta_description": "",
  "logo_url": "",
  "favicon_url": "",
  "helpline_whatsapp": "",
  "helpline_telegram": "",
  "support_email": "",
  "disclaimer_text": "",
  "ethics_discrimination_text": "",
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
  "social_links": {
    "twitter": "",
    "facebook": "",
    "linkedin": "",
    "instagram": "",
    "youtube": ""
  },
  "about_content": "<article class=\"privacy-policy\">\n\n  <header>\n    <h1>Privacy Policy</h1>\n    <p><strong>Effective Date:</strong> 12 December 2026</p>\n    <p><strong>AlyonoGame</strong> (alyonogame.com) is an open, browse-only mobile game directory. You do not need an account to read reviews, check app details, or flag a listing. This policy explains what limited data is processed when you visit the site and how we handle it.</p>\n  </header>\n\n  <section>\n    <h2>1. Information We Collect—and What We Skip</h2>\n    <p>We keep data collection to the bare minimum needed to keep the site running and respond to visitors:</p>\n\n    <dl>\n      <dt><strong>Browsing &amp; Infrastructure Logs (Cloudflare)</strong></dt>\n      <dd>AlyonoGame is routed through <a href=\"https://www.cloudflare.com/\" target=\"_blank\" rel=\"noopener noreferrer\">Cloudflare</a> for content delivery and protection against automated attacks. As part of standard web traffic handling, Cloudflare may temporarily process technical signals such as your IP address, browser type, and request timestamps to filter bots and keep the site online. We do not use these logs to build personal profiles or track you across other websites.</dd>\n\n      <dt><strong>Anonymous Reports &amp; Comments</strong></dt>\n      <dd>You can submit a listing issue through our <a href=\"/report-removal\">Report / DMCA</a> page or leave feedback without creating an account or entering your name, email, or phone number. When you use these anonymous options, we receive only the message you type and do not collect personal identifiers.</dd>\n\n      <dt><strong>Direct Messages &amp; Support Emails</strong></dt>\n      <dd>If you reach out through our <a href=\"/contact\">Contact Support</a> page or email us directly, we receive your email address and whatever details you choose to include. We use that information strictly to reply to your inquiry, verify a correction, or process a legal request. Please avoid sending sensitive personal documents (such as bank details or government IDs) in your message.</dd>\n    </dl>\n  </section>\n\n  <section>\n    <h2>2. Cookies, Security Tokens &amp; Advertising</h2>\n    <p><strong>Essential Security Cookies:</strong> Cloudflare may set a strictly necessary cookie or security token in your browser to verify that you are a real visitor rather than an automated script. You can clear or block cookies in your browser settings at any time, though doing so may occasionally trigger a standard human-verification check.</p>\n    <p><strong>Advertising &amp; Third-Party Trackers:</strong> AlyonoGame does not currently display third-party advertisements or run cross-site ad tracking scripts. If we introduce advertising or analytics partners in the future, we will update this page to disclose those services and your opt-out choices before they take effect.</p>\n  </section>\n\n  <section>\n    <h2>3. Data Retention &amp; Sharing</h2>\n    <p>We do not sell, rent, or trade visitor email addresses or messages. Support emails are kept only as long as needed to resolve your request or maintain a record of a formal takedown or dispute. We disclose information only if required by applicable Indian law, a valid court order, or a lawful government request.</p>\n  </section>\n\n  <section>\n    <h2>4. External Store &amp; Developer Links</h2>\n    <p>Verified game profiles on AlyonoGame link directly to official app stores (such as Google Play or the Apple App Store) or publisher websites. Once you leave alyonogame.com, your activity is governed by the privacy policy of that external platform, not ours. For more on how we handle outbound links, see our <a href=\"/disclaimer\">Disclaimer</a> and <a href=\"/terms\">Terms of Service</a>.</p>\n  </section>\n\n  <section>\n    <h2>5. Children's Privacy</h2>\n    <p>Because AlyonoGame does not offer user accounts or registration forms, we do not knowingly collect personal data from individuals under 18 years of age, in line with Section 9 of the Digital Personal Data Protection Act, 2023. If you are a parent or guardian and believe a minor has sent us personal contact details by email, write to us and we will delete the message promptly.</p>\n  </section>\n\n  <section>\n    <h2>6. Your Rights &amp; Grievance Officer</h2>\n    <p>Under the Information Technology Act, 2000 and the Digital Personal Data Protection Act, 2023, if you have shared personal details with us (for example, by emailing support), you have the right to request a summary of that data, ask for corrections, or request its deletion.</p>\n    <p>For privacy requests, data erasure, or formal grievances, contact our Grievance Officer:</p>\n    <p>\n      <strong>Rahul Khan</strong> — Grievance Officer, AlyonoGame<br>\n      Email: <a href=\"mailto:rahulkhan@alyonogame.com\">rahulkhan@alyonogame.com</a>\n    </p>\n    <p>We aim to acknowledge privacy inquiries within 24 hours and resolve them within 15 days.</p>\n  </section>\n\n  <section>\n    <h2>7. Changes to This Policy</h2>\n    <p>If our technical setup, hosting, or legal obligations change, we will revise this policy and update the effective date at the top of the page.</p>\n  </section>\n\n</article>\n",
  "gemini_model": "gemini-2.5-flash",
  "hero_title_color": "classic-dark",
  "last_updated": "2026-12-12T05:09:32.340Z",
  "hero_title_style": "modern",
  "hero_title_animation": "fade-in",
  "cloudinary_upload_preset": "uploads",
  "cloudinary_cloud_name": "dtbsc0dtr",
  "canonical_domain": "https://alyonogame.com/",
  "hero_title_visible": true,
  "hero_title_subtitle": "",
  "ethics_meta_description": "",
  "privacy_content": "",
  "ethics_meta_title": "",
  "new_apps_meta_title": "",
  "responsibility_meta_title": "",
  "new_apps_meta_description": "",
  "secure_index_subtitle": "",
  "contact_meta_title": "",
  "notice_meta_title": "",
  "developers_meta_title": "",
  "privacy_meta_description": "",
  "categories_meta_description": "",
  "report_removal_meta_title": "",
  "videos_meta_description": "",
  "disclaimer_meta_description": "",
  "terms_meta_title": "",
  "responsibility_meta_description": "",
  "report_removal_meta_description": "",
  "faq_meta_description": "",
  "news_meta_description": "",
  "disclaimer_meta_title": "",
  "contact_meta_description": "",
  "notice_meta_description": "",
  "privacy_meta_title": "",
  "seo_title": "",
  "about_meta_title": "",
  "terms_content": "",
  "terms_meta_description": "",
  "portal_heading": "",
  "news_meta_title": "",
  "faq_meta_title": "",
  "seo_keywords": "",
  "categories_meta_title": "",
  "ga_tracking_id": "",
  "report_removal_content": "",
  "important_notice_heading": "",
  "about_meta_description": "",
  "disclaimer_heading": "",
  "responsibility_content": "",
  "hero_title_text": "",
  "ethics_heading": "",
  "developers_meta_description": "",
  "secure_index_title": "",
  "videos_meta_title": "",
  "trending_searches": "",
  "important_notice": ""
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
