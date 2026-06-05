"""Canonical registry of the 13 data sources (+ the internal `second_mind` source)."""

from __future__ import annotations

from dataclasses import dataclass, field

from app.config import Settings

REQUIRED_SOURCES = ["github", "notion", "apple_health"]


@dataclass(frozen=True)
class SourceSpec:
    name: str
    display_name: str
    group: str  # bundled | community | custom | internal
    auth_kind: str  # token | oauth | none | file
    description: str
    tables: list[str] = field(default_factory=list)
    env_vars: list[str] = field(default_factory=list)
    install_kind: str = "add_name"  # add_name | add_file
    spec_subpath: str | None = None
    custom: bool = False
    file_backed: bool = False

    @property
    def required(self) -> bool:
        return self.name in REQUIRED_SOURCES


SOURCES: list[SourceSpec] = [
    SourceSpec(
        "github",
        "GitHub",
        "bundled",
        "token",
        "Code output: pulls, commits, issues, repos.",
        tables=["pulls", "commits", "issues", "repos"],
        env_vars=["GITHUB_TOKEN"],
    ),
    SourceSpec(
        "notion",
        "Notion",
        "bundled",
        "token",
        "Declared intentions / journaling: pages, databases, blocks.",
        tables=["pages", "databases", "blocks"],
        env_vars=["NOTION_API_KEY"],
    ),
    SourceSpec(
        "slack",
        "Slack",
        "bundled",
        "token",
        "Communication: channels, messages, users.",
        tables=["channels", "messages", "users"],
        env_vars=["SLACK_BOT_TOKEN"],
    ),
    SourceSpec(
        "todoist",
        "Todoist",
        "community",
        "token",
        "Tasks promised vs completed.",
        tables=["tasks", "projects"],
        env_vars=["TODOIST_API_TOKEN"],
        install_kind="add_file",
        spec_subpath="sources/community/todoist/manifest.yaml",
    ),
    SourceSpec(
        "cal",
        "Cal.com",
        "community",
        "token",
        "Meetings booked / kept.",
        tables=["bookings", "event_types"],
        env_vars=["CAL_API_KEY"],
        install_kind="add_file",
        spec_subpath="sources/community/cal/manifest.yaml",
    ),
    SourceSpec(
        "hn",
        "Hacker News",
        "community",
        "none",
        "What the user posted / commented (public Algolia API).",
        tables=["search", "items"],
        env_vars=[],
        install_kind="add_file",
        spec_subpath="sources/community/hn/manifest.yaml",
    ),
    SourceSpec(
        "gmail",
        "Gmail",
        "custom",
        "oauth",
        "Email patterns: messages, threads, labels (metadata-first).",
        tables=["messages", "threads", "labels"],
        env_vars=["GMAIL_OAUTH_CLIENT_ID", "GMAIL_OAUTH_CLIENT_SECRET", "GMAIL_ACCESS_TOKEN"],
        install_kind="add_file",
        custom=True,
    ),
    SourceSpec(
        "google_calendar",
        "Google Calendar",
        "custom",
        "oauth",
        "Meeting density / time allocation: calendars, events.",
        tables=["calendars", "events"],
        env_vars=[
            "GOOGLE_CALENDAR_OAUTH_CLIENT_ID",
            "GOOGLE_CALENDAR_OAUTH_CLIENT_SECRET",
            "GOOGLE_CALENDAR_ACCESS_TOKEN",
        ],
        install_kind="add_file",
        custom=True,
    ),
    SourceSpec(
        "youtube",
        "YouTube",
        "custom",
        "oauth",
        "Consumption (live API): subscriptions, liked_videos, activity, playlists.",
        tables=["subscriptions", "liked_videos", "activity", "playlists"],
        env_vars=["YOUTUBE_OAUTH_CLIENT_ID", "YOUTUBE_OAUTH_CLIENT_SECRET", "YOUTUBE_ACCESS_TOKEN"],
        install_kind="add_file",
        custom=True,
    ),
    SourceSpec(
        "spotify",
        "Spotify",
        "custom",
        "oauth",
        "Listening: recently_played, top_tracks, saved_tracks, playlists.",
        tables=["recently_played", "top_tracks", "top_artists", "saved_tracks", "playlists"],
        env_vars=["SPOTIFY_CLIENT_ID", "SPOTIFY_CLIENT_SECRET", "SPOTIFY_ACCESS_TOKEN"],
        install_kind="add_file",
        custom=True,
    ),
    SourceSpec(
        "apple_health",
        "Apple Health",
        "custom",
        "file",
        "Physical baseline (Parquet from export.xml).",
        tables=["sleep", "steps", "heart_rate", "active_energy", "workouts", "mindful_minutes"],
        env_vars=[],
        install_kind="add_file",
        custom=True,
        file_backed=True,
    ),
    SourceSpec(
        "strava",
        "Strava",
        "custom",
        "oauth",
        "Training: activities, athlete.",
        tables=["activities", "athlete"],
        env_vars=["STRAVA_CLIENT_ID", "STRAVA_CLIENT_SECRET", "STRAVA_ACCESS_TOKEN"],
        install_kind="add_file",
        custom=True,
    ),
    SourceSpec(
        "reddit",
        "Reddit",
        "custom",
        "oauth",
        "Browsing/posting: saved, submitted, comments, subscriptions.",
        tables=["saved", "submitted", "comments", "subscriptions"],
        env_vars=[
            "REDDIT_CLIENT_ID",
            "REDDIT_CLIENT_SECRET",
            "REDDIT_USERNAME",
            "REDDIT_ACCESS_TOKEN",
        ],
        install_kind="add_file",
        custom=True,
    ),
    SourceSpec(
        "second_mind",
        "Second Mind (internal)",
        "internal",
        "file",
        "Our own data exposed to Coral: thoughts, intentions, values, identity, personality, twin_states.",
        tables=["thoughts", "intentions", "values", "identity", "personality", "twin_states"],
        env_vars=[],
        install_kind="add_file",
        custom=True,
        file_backed=True,
    ),
]

SOURCES_BY_NAME: dict[str, SourceSpec] = {s.name: s for s in SOURCES}
USER_SOURCES = [s for s in SOURCES if s.group != "internal"]
OPTIONAL_SOURCES = [s.name for s in USER_SOURCES if not s.required]


def get_source(name: str) -> SourceSpec | None:
    return SOURCES_BY_NAME.get(name)


def install_argv(
    spec: SourceSpec, settings: Settings, *, resolved_file: str | None = None
) -> list[str]:
    coral = settings.coral_bin
    if spec.install_kind == "add_name":
        return [coral, "source", "add", spec.name]
    if resolved_file is not None:
        path = resolved_file
    elif spec.custom:
        path = str(settings.coral_specs_path / spec.name / "manifest.yaml")
    elif spec.spec_subpath:
        path = str(settings.coral_repo / spec.spec_subpath)
    else:  # pragma: no cover
        raise ValueError(f"Source {spec.name} has no installable manifest path")
    return [coral, "source", "add", "--file", path]


def remove_argv(spec: SourceSpec, settings: Settings) -> list[str]:
    return [settings.coral_bin, "source", "remove", spec.name]
