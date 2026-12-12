// Database types matching Supabase schema

export interface Tag {
  id: string
  name: string
  slug: string
  created_at: string
}

export interface Post {
  id: string
  slug: string
  title: string
  excerpt: string
  content: string
  featured_image_url: string | null
  published: boolean
  published_at: string | null
  created_at: string
  updated_at: string
  author: string | null
}

export interface PostTag {
  post_id: string
  tag_id: string
}

// Extended types with relations
export interface PostWithTags extends Post {
  post_tags: {
    tags: Tag
  }[]
}

export type PostPreview = Pick<Post, 'id' | 'slug' | 'title' | 'published_at' | 'featured_image_url'>

export interface TagWithPostCount extends Tag {
  post_count?: number
}
