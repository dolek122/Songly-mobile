package com.songly.shared.cache

import com.songly.shared.model.Post
import kotlinx.datetime.Clock
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

@Serializable
data class FeedSnapshot(
	val userId: String? = null,
	val posts: List<Post> = emptyList(),
	val savedAt: String,
) {
	fun encode(): String = json.encodeToString(serializer(), this)

	companion object {
		const val MAX_POSTS = 50

		private val json = Json { ignoreUnknownKeys = true }

		fun of(userId: String?, posts: List<Post>): FeedSnapshot =
			FeedSnapshot(userId = userId, posts = posts.take(MAX_POSTS), savedAt = Clock.System.now().toString())

		fun decode(text: String): FeedSnapshot? =
			runCatching { json.decodeFromString(serializer(), text) }.getOrNull()
	}
}
