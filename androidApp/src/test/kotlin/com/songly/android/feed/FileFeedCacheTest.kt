package com.songly.android.feed

import com.songly.shared.cache.FeedSnapshot
import com.songly.shared.model.Post
import java.io.File
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

class FileFeedCacheTest {

	@get:Rule
	val folder = TemporaryFolder()

	private val post = Post(
		id = "p1",
		authorId = "u2",
		authorDisplayName = "Ola",
		content = "Zapisany post",
		createdAt = "2026-01-01T10:00:00Z",
		likeCount = 3,
		likedByMe = true,
		commentCount = 1,
		shareCount = 0,
		sharedByMe = false,
	)

	@Test
	fun savesLoadsAndClears() = runBlocking {
		val cache = FileFeedCache(File(folder.root, "feed.json"))
		val snapshot = FeedSnapshot.of("me-1", listOf(post))

		assertNull(cache.load())
		cache.save(snapshot)
		assertEquals(snapshot, cache.load())
		cache.clear()
		assertNull(cache.load())
	}

	@Test
	fun damagedFileIsTreatedAsEmpty() = runBlocking {
		val file = File(folder.root, "feed.json").apply { writeText("{\"posts\":") }

		assertNull(FileFeedCache(file).load())
	}
}
