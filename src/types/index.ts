// enums

export type Stage = 'egg' | 'caterpillar' | 'chrysalis' | 'butterfly'
export type GoalType = 'milestone' | 'count' | 'habit'
export type ThemePref = 'light' | 'dark' | 'system'

// core

export interface Profile {
  id: string
  username: string
  display_name: string | null
  avatar_url: string | null
  created_at: string
}

export interface UserSettings {
  user_id: string
  theme: ThemePref
  updated_at: string
}

// tasks

export interface Task {
  id: string
  user_id: string
  name: string
  category: string
  is_paused: boolean
  created_at: string
}

export interface TaskSchedule {
  id: string
  task_id: string
  day_of_week: number  // 0 = sunday, 6 = saturday
  start_time: string   // "HH:MM:SS"
  reminder_minutes_before: number | null
}

export interface TaskCompletion {
  id: string
  task_id: string
  user_id: string
  completed_on: string  // "YYYY-MM-DD"
}

// task with its schedules attached, used on Today and Tasks pages
export interface TaskWithSchedules extends Task {
  task_schedules: TaskSchedule[]
}

// goals

export interface Goal {
  id: string
  user_id: string
  name: string
  type: GoalType
  is_shared: boolean
  target_count: number | null
  current_count: number
  created_at: string
}

export interface Milestone {
  id: string
  goal_id: string
  title: string
  is_completed: boolean
  completed_at: string | null
  sort_order: number
}

export interface GoalTask {
  goal_id: string
  task_id: string
}

// goal with milestones and linked tasks attached, used on GoalDetail
export interface GoalWithDetails extends Goal {
  milestones: Milestone[]
  goal_tasks: { task_id: string }[]
}

// social

export interface Follow {
  follower_id: string
  following_id: string
  created_at: string
}

export interface Challenge {
  id: string
  created_by: string
  title: string
  start_date: string   // "YYYY-MM-DD"
  end_date: string     // "YYYY-MM-DD"
  created_at: string
}

export interface ChallengeMember {
  challenge_id: string
  user_id: string
  joined_at: string
}

export interface ChallengeProgress {
  id: string
  challenge_id: string
  user_id: string
  date: string  // "YYYY-MM-DD"
}

// computed/view types

// profile enriched with computed streak + stage, used on PublicProfile, Leaderboard
export interface PublicProfile extends Profile {
  streak: number
  stage: Stage
  follower_count: number
  following_count: number
  shared_goals: Goal[]
}

// challenge with member list and each member's check-in count, used on ChallengeDetail
export interface ChallengeWithProgress extends Challenge {
  members: (Profile & { checkins: number })[]
}
