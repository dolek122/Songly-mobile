package com.songly.android.feed

import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import com.songly.android.FakeBackend
import com.songly.android.MainDispatcherRule
import com.songly.android.pageJson
import com.songly.android.postJson
import com.songly.android.profileJson
import com.songly.shared.cache.FeedSnapshot
import com.songly.shared.model.Post
import io.ktor.http.HttpStatusCode
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], qualifiers = "w411dp-h891dp-xhdpi")
class OfflineFeedTest {

	@get:Rule(order = 0)
	val mainDispatcher = MainDispatcherRule()

	@get:Rule(order = 1)
	val compose = createComposeRule()

	private class MemoryFeedCache(var snapshot: FeedSnapshot?) : FeedCache {
		override suspend fun load(): FeedSnapshot? = snapshot

		override suspend fun save(snapshot: FeedSnapshot) {
			this.snapshot = snapshot
		}

		override suspend fun clear() {
			snapshot = null
		}
	}

	private fun savedPost(id: String, content: String) = Post(
		id = id,
		authorId = "u2",
		authorDisplayName = "Ola",
		content = content,
		createdAt = "2026-01-01T10:00:00Z",
		likeCount = 0,
		likedByMe = false,
		commentCount = 0,
		shareCount = 0,
		sharedByMe = false,
	)

	private fun show(backend: FakeBackend, cache: FeedCache) {
		compose.setContent {
			FeedScreen(
				viewModel = FeedViewModel(backend.client(), cache),
				onSessionExpired = {},
				onCreatePost = {},
				onOpenComments = {},
				onOpenUserProfile = {},
				onOpenNotifications = {},
			)
		}
	}

	private fun awaitText(text: String) {
		compose.waitUntil(timeoutMillis = 5_000) {
			compose.onAllNodesWithText(text, substring = true).fetchSemanticsNodes().isNotEmpty()
		}
	}

	@Test
	fun savedPostsStayOnScreenWithoutConnection() {
		val backend = FakeBackend().apply {
			on("/api/v1/feed", HttpStatusCode.ServiceUnavailable) { "" }
		}
		val cache = MemoryFeedCache(FeedSnapshot.of("me-1", listOf(savedPost("p1", "Zapisany post"))))
		show(backend, cache)

		awaitText("Brak połączenia")
		compose.onNodeWithText("Zapisany post").assertIsDisplayed()
	}

	@Test
	fun freshFeedReplacesSavedOneAndIsSavedForNextTime() {
		val backend = FakeBackend().apply {
			onJson("/api/v1/feed", pageJson(postJson("p2", "Świeży post"), number = 0, totalPages = 1))
			onJson("/api/v1/profiles/me", profileJson())
		}
		val cache = MemoryFeedCache(FeedSnapshot.of("me-1", listOf(savedPost("p1", "Zapisany post"))))
		show(backend, cache)

		awaitText("Świeży post")
		compose.onAllNodesWithText("Zapisany post").assertCountEquals(0)
		compose.onAllNodesWithText("Brak połączenia", substring = true).assertCountEquals(0)
		compose.waitUntil(timeoutMillis = 5_000) { cache.snapshot?.posts?.map { it.id } == listOf("p2") }
	}
}
