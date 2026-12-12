package com.songly.android.widget

import com.songly.android.FakeBackend
import com.songly.shared.model.FriendNowPlaying
import com.songly.shared.model.NowPlayingStatus
import io.ktor.http.HttpStatusCode
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class NowPlayingWidgetContentTest {

	private fun friend(id: String, name: String?, title: String, artist: String? = null, playing: Boolean = true) =
		FriendNowPlaying(
			userId = id,
			displayName = name,
			status = NowPlayingStatus(provider = "spotify", title = title, artist = artist, playing = playing),
		)

	@Test
	fun playingFriendsComeFirstAndAtMostThreeAreShown() {
		val content = listeningContent(
			listOf(
				friend("1", "Ola", "Teardrop", artist = "Massive Attack", playing = false),
				friend("2", "Bartek", "Nightcall", artist = "Kavinsky"),
				friend("3", "Kasia", "Time"),
				friend("4", "Michał", "Intro", artist = "The xx"),
				FriendNowPlaying(userId = "5", displayName = "Zosia", status = null),
			),
		)

		assertEquals(listOf("Bartek", "Kasia", "Michał"), content.friends.map { it.name })
		assertEquals("Kavinsky — Nightcall", content.friends.first().track)
		assertEquals("Time", content.friends[1].track)
	}

	@Test
	fun friendWithoutNameIsStillShown() {
		val content = listeningContent(listOf(friend("1", null, "Teardrop")))

		assertEquals("Znajomy", content.friends.single().name)
	}

	@Test
	fun loggedOutWidgetAsksToSignIn() = runBlocking {
		val client = FakeBackend().client().also { it.logout() }

		assertEquals(NowPlayingWidgetContent.SignedOut, loadWidgetContent(client))
	}

	@Test
	fun serverProblemShowsOfflineNote() = runBlocking {
		val backend = FakeBackend().apply {
			on("/api/v1/now-playing/friends", HttpStatusCode.ServiceUnavailable) { "" }
		}

		assertEquals(NowPlayingWidgetContent.Offline, loadWidgetContent(backend.client()))
	}

	@Test
	fun signedInWidgetListsFriendsFromServer() = runBlocking {
		val backend = FakeBackend().apply {
			onJson(
				"/api/v1/now-playing/friends",
				"""[{"userId":"2","displayName":"Bartek","avatarUrl":null,"status":{"provider":"spotify","title":"Nightcall","artist":"Kavinsky","playing":true}}]""",
			)
		}

		val content = loadWidgetContent(backend.client())

		assertEquals(NowPlayingWidgetContent.Listening(listOf(ListeningFriend("Bartek", "Kavinsky — Nightcall", true))), content)
	}
}
