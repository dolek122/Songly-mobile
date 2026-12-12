package com.songly.shared.cache

import com.songly.shared.model.Post
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

class FeedSnapshotTest {

	private fun post(id: String) = Post(
		id = id,
		authorId = "u1",
		authorDisplayName = "Ola",
		content = "Post $id",
		createdAt = "2026-01-01T10:00:00Z",
		likeCount = 0,
		likedByMe = false,
		commentCount = 0,
		shareCount = 0,
		sharedByMe = false,
	)

	@Test
	fun survivesEncodeAndDecode() {
		val snapshot = FeedSnapshot.of("me-1", listOf(post("p1"), post("p2")))

		assertEquals(snapshot, FeedSnapshot.decode(snapshot.encode()))
	}

	@Test
	fun keepsOnlyTheNewestPosts() {
		val snapshot = FeedSnapshot.of("me-1", (1..80).map { post("p$it") })

		assertEquals(FeedSnapshot.MAX_POSTS, snapshot.posts.size)
		assertEquals("p1", snapshot.posts.first().id)
	}

	@Test
	fun damagedFileReadsAsNoSnapshot() {
		assertNull(FeedSnapshot.decode("{\"posts\":[{\"id\""))
		assertNull(FeedSnapshot.decode(""))
	}
}
