package com.songly.android.widget

import com.songly.shared.model.FriendNowPlaying
import com.songly.shared.network.SonglyApiClient

const val WIDGET_MAX_FRIENDS = 3

sealed interface NowPlayingWidgetContent {
	data object SignedOut : NowPlayingWidgetContent
	data object Offline : NowPlayingWidgetContent
	data class Listening(val friends: List<ListeningFriend>) : NowPlayingWidgetContent
}

data class ListeningFriend(val name: String, val track: String, val playing: Boolean)

fun listeningContent(friends: List<FriendNowPlaying>): NowPlayingWidgetContent.Listening =
	NowPlayingWidgetContent.Listening(
		friends.mapNotNull { friend ->
			val status = friend.status ?: return@mapNotNull null
			ListeningFriend(
				name = friend.displayName ?: "Znajomy",
				track = listOfNotNull(status.artist?.takeIf { it.isNotBlank() }, status.title).joinToString(" — "),
				playing = status.playing,
			)
		}.sortedByDescending { it.playing }.take(WIDGET_MAX_FRIENDS),
	)

suspend fun loadWidgetContent(client: SonglyApiClient): NowPlayingWidgetContent {
	if (!client.isLoggedIn()) return NowPlayingWidgetContent.SignedOut
	return runCatching { listeningContent(client.friendsNowPlaying()) }
		.getOrElse { NowPlayingWidgetContent.Offline }
}
