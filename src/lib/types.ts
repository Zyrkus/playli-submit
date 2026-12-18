export type Role = "artist" | "curator" | "admin";
export type Tier = "free" | "premium";
export type Status = "pending" | "accepted" | "declined" | "expired";

export interface Profile {
  id: string;
  email: string | null;
  display_name: string | null;
  artist_name: string | null;
  spotify_artist_url: string | null;
  instagram: string | null;
  role: Role;
  lang: "de" | "en";
  credits: number;
  deletion_requested_at: string | null;
  created_at: string;
}

export interface Playlist {
  id: string;
  curator_id: string;
  spotify_id: string;
  name: string;
  description: string | null;
  tags: string[];
  image_url: string | null;
  followers: number | null;
  accepts_submissions: boolean;
  allow_free: boolean;
  premium_cost: number;
  sort: number;
  approved?: boolean;
  market?: "gsa" | "lofi_intl";
}

export interface Track {
  id: string;
  spotify_id: string;
  title: string;
  artist_names: string[];
  artist_ids: string[];
  image_url: string | null;
  release_date: string | null;
  duration_ms: number | null;
  explicit: boolean | null;
}

export interface Submission {
  id: string;
  artist_id: string;
  track_id: string;
  playlist_id: string;
  tier: Tier;
  credits_spent: number;
  status: Status;
  pitch: string | null;
  tags: string[];
  match_score: number | null;
  feedback: string | null;
  due_at: string | null;
  decided_at: string | null;
  created_at: string;
}
