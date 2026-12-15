package com.songly.android.comments

import com.songly.android.FakeBackend
import com.songly.android.MainDispatcherRule
import com.songly.android.communityJson
import com.songly.android.pageJson
import com.songly.android.postJson
import com.songly.android.profileJson
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class CommentModerationTest {

	@get:Rule
	val mainDispatcher = MainDispatcherRule()

	private fun commentJson(id: String, authorId: String): String =
		"""{"id":"$id","postId":"p1","authorId":"$authorId","authorDisplayName":"Autor","authorAvatarUrl":null,""" +
			""""content":"treść","createdAt":"2026-01-01T10:00:00Z"}"""

	private fun backend(communityId: String?, myRole: String? = null) = FakeBackend().apply {
		onJson(
			"/api/v1/posts/p1/comments",
			pageJson("${commentJson("own", "me-1")},${commentJson("other", "other-1")}", number = 0, totalPages = 1),
		)
		onJson("/api/v1/profiles/me", profileJson("me-1"))
		val post = postJson("p1", "post", authorId = "author-1", authorName = "Autor")
		onJson("/api/v1/posts/p1", if (communityId == null) post else post.dropLast(1) + ""","communityId":"$communityId"}""")
		if (communityId != null) onJson("/api/v1/communities/$communityId", communityJson(communityId, myRole))
	}

	private fun loaded(backend: FakeBackend): CommentsUiState = loadedViewModel(backend).uiState

	private fun loadedViewModel(backend: FakeBackend): CommentsViewModel {
		val viewModel = CommentsViewModel(backend.client(), "p1")
		viewModel.load()
		val deadline = System.currentTimeMillis() + 5_000
		while (viewModel.uiState.isLoading && System.currentTimeMillis() < deadline) Thread.sleep(20)
		return viewModel
	}

	private fun CommentsUiState.comment(id: String) = comments.first { it.id == id }

	@Test
	fun moderatorOfPostsCommunity_canRemoveOthersComments() {
		val state = loaded(backend(communityId = "c1", myRole = "MODERATOR"))

		assertTrue(state.canDelete(state.comment("other")))
		assertTrue(state.isModeration(state.comment("other")))
		assertTrue(state.canDelete(state.comment("own")))
		assertFalse(state.isModeration(state.comment("own")))
		assertFalse(state.canReport(state.comment("other")))
	}

	@Test
	fun regularMember_canRemoveOnlyOwnComments() {
		val state = loaded(backend(communityId = "c1", myRole = "MEMBER"))

		assertTrue(state.canDelete(state.comment("own")))
		assertFalse(state.canDelete(state.comment("other")))
		assertTrue(state.canReport(state.comment("other")))
	}

	@Test
	fun othersCommentsCanBeReportedOnce_andThankYouNamesTheAdministration() {
		val viewModel = loadedViewModel(backend(communityId = null))
		val other = viewModel.uiState.comment("other")

		assertTrue(viewModel.uiState.canReport(other))
		assertFalse(viewModel.uiState.canReport(viewModel.uiState.comment("own")))

		viewModel.markReported(other)

		assertFalse(viewModel.uiState.canReport(other))
		assertEquals("Dziękujemy — zgłoszenie trafiło do administracji.", viewModel.uiState.notice)
	}

	@Test
	fun communityCommentReport_thanksTheModerators() {
		val viewModel = loadedViewModel(backend(communityId = "c1", myRole = "MEMBER"))

		viewModel.markReported(viewModel.uiState.comment("other"))

		assertEquals("Dziękujemy — zgłoszenie trafiło do moderatorów.", viewModel.uiState.notice)
	}

	@Test
	fun unknownPostContext_hidesReporting() {
		val backend = FakeBackend().apply {
			onJson("/api/v1/posts/p1/comments", pageJson(commentJson("other", "other-1"), number = 0, totalPages = 1))
			onJson("/api/v1/profiles/me", profileJson("me-1"))
		}
		val state = loaded(backend)

		assertNull(state.inCommunity)
		assertFalse(state.canReport(state.comment("other")))
	}

	@Test
	fun postOutsideCommunity_allowsOnlyOwnComments() {
		val state = loaded(backend(communityId = null))

		assertTrue(state.canDelete(state.comment("own")))
		assertFalse(state.canDelete(state.comment("other")))
	}
}
