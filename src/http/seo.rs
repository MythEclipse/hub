use laravel::head::{self, Head, Icon, ImageType, Link, Media, Meta, OgImage, OgType, TwitterCard, TwitterImage};
use laravel::http::Request;
use serde_json::json;

pub const SITE_NAME: &str = "Asep Haryana Saputra — Signal Room";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Locale {
    Id,
    En,
}

impl Locale {
    pub const ALL: [Locale; 2] = [Locale::Id, Locale::En];

    pub fn code(self) -> &'static str {
        match self {
            Locale::Id => "id",
            Locale::En => "en",
        }
    }

    fn parse(value: &str) -> Option<Self> {
        match value {
            "id" => Some(Locale::Id),
            "en" => Some(Locale::En),
            _ => None,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PageKind {
    Portfolio,
    Dashboard,
}

#[derive(Debug, Clone, Copy)]
pub struct SeoCopy {
    pub title: &'static str,
    pub description: &'static str,
    pub image_alt: &'static str,
    pub og_locale: &'static str,
    pub og_locale_alt: &'static str,
}

pub fn copy_for(kind: PageKind, locale: Locale) -> SeoCopy {
    match (kind, locale) {
        (PageKind::Portfolio, Locale::Id) => SeoCopy {
            title: "Asep Haryana Saputra — Signal Room",
            description: "Engineer backend dan infrastruktur. Portofolio yang didukung telemetri host langsung, dan setiap klaimnya bisa dicek.",
            image_alt: "Asep Haryana Saputra — Signal Room (portofolio infrastruktur langsung bergaya pixel 16-bit)",
            og_locale: "id_ID",
            og_locale_alt: "en_US",
        },
        (PageKind::Portfolio, Locale::En) => SeoCopy {
            title: "Asep Haryana Saputra — Signal Room",
            description: "Backend and infrastructure engineer. A portfolio backed by live host telemetry, where every claim is checkable.",
            image_alt: "Asep Haryana Saputra — Signal Room (16-bit pixelated live infrastructure portfolio)",
            og_locale: "en_US",
            og_locale_alt: "id_ID",
        },
        (PageKind::Dashboard, Locale::Id) => SeoCopy {
            title: "Infrastruktur Langsung — Signal Room",
            description: "Monitor systemd, Prometheus, dan router LLM secara langsung dari host1760805970.",
            image_alt: "Dasbor Infrastruktur Langsung — Signal Room (telemetri host1760805970 bergaya pixel 16-bit)",
            og_locale: "id_ID",
            og_locale_alt: "en_US",
        },
        (PageKind::Dashboard, Locale::En) => SeoCopy {
            title: "Live Infrastructure — Signal Room",
            description: "Real-time systemd, Prometheus, and LLM router monitor served directly from host1760805970.",
            image_alt: "Live Infrastructure Dashboard — Signal Room (16-bit pixelated host1760805970 telemetry)",
            og_locale: "en_US",
            og_locale_alt: "id_ID",
        },
    }
}

/// Reads the `/{locale}` prefix, if the path carries one.
pub fn locale_from_path(pathname: &str) -> Option<Locale> {
    pathname
        .split('/')
        .find(|segment| !segment.is_empty())
        .and_then(Locale::parse)
}

/// Detects whether a request targets the live dashboard or the portfolio.
pub fn resolve_page_kind(pathname: &str) -> PageKind {
    let segments: Vec<&str> = pathname.split('/').filter(|segment| !segment.is_empty()).collect();
    let sub = if locale_from_path(pathname).is_some() {
        segments.get(1).copied()
    } else {
        segments.first().copied()
    };
    if sub == Some("dashboard") {
        PageKind::Dashboard
    } else {
        PageKind::Portfolio
    }
}

/// Picks the locale for a document request.
///
/// An explicit path prefix always wins over the header: someone who followed a
/// link to `/en` must not be redirected to Indonesian because their browser
/// happens to be set to it.
pub fn resolve_locale(pathname: &str, accept_language: Option<&str>) -> Locale {
    if let Some(from_path) = locale_from_path(pathname) {
        return from_path;
    }

    if let Some(header) = accept_language {
        let mut ranked: Vec<(f64, String)> = header
            .split(',')
            .filter_map(|part| {
                let mut pieces = part.trim().split(';');
                let tag = pieces.next()?.trim();
                if tag.is_empty() {
                    return None;
                }
                let base = tag.split('-').next().unwrap_or("").to_lowercase();
                let q = pieces
                    .map(str::trim)
                    .find_map(|param| param.strip_prefix("q="))
                    .and_then(|value| value.parse::<f64>().ok())
                    .unwrap_or(1.0);
                if !q.is_finite() {
                    return None;
                }
                Some((q, base))
            })
            .collect();

        ranked.sort_by(|a, b| b.0.total_cmp(&a.0));
        for (_, base) in ranked {
            if let Some(locale) = Locale::parse(&base) {
                return locale;
            }
        }
    }

    Locale::Id
}

/// Merges the per-request head into the response and returns the raw JSON-LD
/// script for the root view.
///
/// The framework head covers title, description, canonical, hreflang, Open
/// Graph and Twitter. JSON-LD keeps the single `@graph` document the old
/// server emitted, so it is handed to the root view as trusted markup.
pub fn apply_head(request: &Request, locale: Locale, kind: PageKind) -> String {
    let origin = request.origin();
    let origin = origin.trim_end_matches('/');
    let subpath = match kind {
        PageKind::Dashboard => "/dashboard",
        PageKind::Portfolio => "",
    };
    let canonical = format!("{origin}/{}{subpath}", locale.code());
    let og_image = match kind {
        PageKind::Dashboard => {
            format!("{origin}/og/og-dashboard-{}.png", locale.code())
        }
        PageKind::Portfolio => format!("{origin}/og/og-{}.png", locale.code()),
    };
    let copy = copy_for(kind, locale);

    head::merge(
        Head::new()
            .exact_title(copy.title)
            .description(copy.description)
            .canonical_url(&canonical)
            .alternate("id", format!("{origin}/id{subpath}"))
            .alternate("en", format!("{origin}/en{subpath}"))
            .alternate("x-default", format!("{origin}/id{subpath}"))
            .og_type(OgType::Website)
            .og_site_name(SITE_NAME)
            .og_locale(copy.og_locale)
            .meta_tag(Meta::property("og:url", &canonical))
            .meta_tag(Meta::property("og:locale:alternate", copy.og_locale_alt))
            .og_image(OgImage::new(&og_image).alt(copy.image_alt).size(1200, 630))
            .meta_tag(Meta::property("og:image:type", "image/png"))
            .twitter_card(TwitterCard::SummaryLargeImage)
            .twitter_image(TwitterImage::new(&og_image).alt(copy.image_alt)),
    );

    json_ld_script(origin, locale, kind)
}

fn json_ld_script(origin: &str, locale: Locale, kind: PageKind) -> String {
    let copy = copy_for(kind, locale);
    let subpath = match kind {
        PageKind::Dashboard => "/dashboard",
        PageKind::Portfolio => "",
    };
    let canonical = format!("{origin}/{}{subpath}", locale.code());
    let page_type = match kind {
        PageKind::Dashboard => "WebPage",
        PageKind::Portfolio => "ProfilePage",
    };

    let document = json!({
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "Person",
                "@id": format!("{origin}/#person"),
                "name": "Asep Haryana Saputra",
                "url": if origin.is_empty() { "/" } else { origin },
                "jobTitle": "Backend & Infrastructure Engineer",
                "image": format!("{origin}/brand/logo-mark.png"),
                "sameAs": [
                    "https://github.com/MythEclipse",
                    "https://www.linkedin.com/in/mytheclipse/",
                ],
                "knowsAbout": [
                    "Rust",
                    "TypeScript",
                    "Node.js",
                    "Hono",
                    "PostgreSQL",
                    "Systemd",
                    "Linux Infrastructure",
                ],
            },
            {
                "@type": "WebSite",
                "@id": format!("{origin}/#website"),
                "url": if origin.is_empty() { "/" } else { origin },
                "name": SITE_NAME,
                "publisher": { "@id": format!("{origin}/#person") },
            },
            {
                "@type": page_type,
                "@id": format!("{canonical}#page"),
                "url": canonical,
                "name": copy.title,
                "description": copy.description,
                "inLanguage": locale.code(),
                "mainEntity": { "@id": format!("{origin}/#person") },
                "isPartOf": { "@id": format!("{origin}/#website") },
            },
        ],
    });

    let serialized = serde_json::to_string(&document)
        .expect("the JSON-LD document is always serializable")
        .replace('<', "\\u003c");

    format!("<script type=\"application/ld+json\">{serialized}</script>")
}

/// Head defaults shared by every page.
pub fn default_head() -> Head {
    Head::new()
        .meta("author", "Asep Haryana Saputra")
        .meta("application-name", "Signal Room")
        .meta("color-scheme", "dark light")
        .theme_color("#0b0e0c")
        .theme_color_for(Media::Light, "#f2efe6")
        .icon(Icon::new("/favicon.svg?v=2").mime(ImageType::Svg))
        .icon(Icon::new("/favicon-32x32.png?v=2").mime(ImageType::Png).sizes("32x32"))
        .icon(Icon::new("/favicon-16x16.png?v=2").mime(ImageType::Png).sizes("16x16"))
        .link(Link::new("shortcut icon", "/favicon.ico?v=2").attr("type", "image/x-icon"))
        .apple_touch_icon(
            Icon::new("/apple-touch-icon.png?v=2")
                .mime(ImageType::Png)
                .sizes("180x180"),
        )
        .manifest("/site.webmanifest?v=2")
        .preconnect("https://fonts.bunny.net")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_supported_locale_prefixes() {
        assert_eq!(locale_from_path("/id"), Some(Locale::Id));
        assert_eq!(locale_from_path("/en/dashboard"), Some(Locale::En));
        assert_eq!(locale_from_path("/fr/dashboard"), None);
        assert_eq!(locale_from_path("/"), None);
    }

    #[test]
    fn distinguishes_dashboard_from_portfolio_routes() {
        assert_eq!(resolve_page_kind("/"), PageKind::Portfolio);
        assert_eq!(resolve_page_kind("/id"), PageKind::Portfolio);
        assert_eq!(resolve_page_kind("/en"), PageKind::Portfolio);
        assert_eq!(resolve_page_kind("/id/dashboard"), PageKind::Dashboard);
        assert_eq!(resolve_page_kind("/en/dashboard"), PageKind::Dashboard);
        assert_eq!(resolve_page_kind("/dashboard"), PageKind::Dashboard);
    }

    #[test]
    fn prefers_explicit_path_prefix_over_accept_language() {
        assert_eq!(resolve_locale("/en", Some("id-ID,id;q=0.9")), Locale::En);
        assert_eq!(resolve_locale("/id/dashboard", Some("en-US,en;q=0.9")), Locale::Id);
    }

    #[test]
    fn reads_accept_language_quality_weights_when_no_prefix_exists() {
        assert_eq!(resolve_locale("/", Some("en-US,en;q=0.9,id;q=0.5")), Locale::En);
        assert_eq!(resolve_locale("/", Some("id-ID,id;q=0.8,en;q=0.4")), Locale::Id);
        assert_eq!(resolve_locale("/", None), Locale::Id);
    }

    #[test]
    fn json_ld_is_a_single_graph_document() {
        let script = json_ld_script("https://asepharyana.my.id", Locale::En, PageKind::Portfolio);
        let start = script.find('>').unwrap() + 1;
        let end = script.rfind("</script>").unwrap();
        let value: serde_json::Value = serde_json::from_str(&script[start..end]).unwrap();

        assert_eq!(value["@context"], "https://schema.org");
        let graph = value["@graph"].as_array().unwrap();
        assert!(graph.iter().any(|node| node["@type"] == "Person"));
        assert!(graph.iter().any(|node| node["@type"] == "WebSite"));
        assert!(graph.iter().any(|node| node["@type"] == "ProfilePage"));
    }

    #[test]
    fn dashboard_json_ld_uses_webpage_and_dashboard_copy() {
        let script = json_ld_script("https://asepharyana.my.id", Locale::Id, PageKind::Dashboard);
        assert!(script.contains("Infrastruktur Langsung"));
        assert!(script.contains("\"@type\":\"WebPage\""));
        assert!(script.contains("https://asepharyana.my.id/id/dashboard#page"));
    }
}
