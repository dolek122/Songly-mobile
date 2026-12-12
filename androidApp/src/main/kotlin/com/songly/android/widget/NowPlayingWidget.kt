package com.songly.android.widget

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.ColorFilter
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.Image
import androidx.glance.ImageProvider
import androidx.glance.action.ActionParameters
import androidx.glance.action.actionStartActivity
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.action.ActionCallback
import androidx.glance.appwidget.action.actionRunCallback
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.provideContent
import androidx.glance.appwidget.updateAll
import androidx.glance.background
import androidx.glance.layout.Alignment
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.padding
import androidx.glance.layout.size
import androidx.glance.layout.width
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import com.songly.android.MainActivity
import com.songly.android.R
import com.songly.android.SonglyApplication

class NowPlayingWidget : GlanceAppWidget() {

	override suspend fun provideGlance(context: Context, id: GlanceId) {
		val client = (context.applicationContext as SonglyApplication).apiClient
		val content = loadWidgetContent(client)
		provideContent { WidgetBody(content) }
	}

	companion object {
		suspend fun refreshAll(context: Context) {
			runCatching { NowPlayingWidget().updateAll(context) }
		}
	}
}

class RefreshNowPlayingWidget : ActionCallback {
	override suspend fun onAction(context: Context, glanceId: GlanceId, parameters: ActionParameters) {
		NowPlayingWidget().update(context, glanceId)
	}
}

private val Background = ColorProvider(Color(0xFF121212))
private val Green = ColorProvider(Color(0xFF1ED760))
private val TextPrimary = ColorProvider(Color(0xFFFFFFFF))
private val TextSecondary = ColorProvider(Color(0xFFB3B3B3))

@Composable
private fun WidgetBody(content: NowPlayingWidgetContent) {
	Column(
		modifier = GlanceModifier
			.fillMaxSize()
			.background(Background)
			.cornerRadius(20.dp)
			.padding(14.dp)
			.clickable(actionStartActivity<MainActivity>()),
	) {
		Row(modifier = GlanceModifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
			Image(
				provider = ImageProvider(R.drawable.ic_stat_songly),
				contentDescription = null,
				colorFilter = ColorFilter.tint(Green),
				modifier = GlanceModifier.size(20.dp),
			)
			Spacer(modifier = GlanceModifier.width(8.dp))
			Text(
				text = "Teraz słuchają",
				style = TextStyle(color = TextPrimary, fontSize = 15.sp, fontWeight = FontWeight.Bold),
				maxLines = 1,
				modifier = GlanceModifier.defaultWeight(),
			)
			Image(
				provider = ImageProvider(R.drawable.ic_widget_refresh),
				contentDescription = "Odśwież",
				colorFilter = ColorFilter.tint(TextSecondary),
				modifier = GlanceModifier.size(20.dp).clickable(actionRunCallback<RefreshNowPlayingWidget>()),
			)
		}
		when (content) {
			NowPlayingWidgetContent.SignedOut -> Note("Zaloguj się w Songly, żeby widzieć, czego słuchają znajomi.")
			NowPlayingWidgetContent.Offline -> Note("Brak połączenia. Stuknij, żeby otworzyć Songly.")
			is NowPlayingWidgetContent.Listening ->
				if (content.friends.isEmpty()) {
					Note("Nikt ze znajomych nic teraz nie gra.")
				} else {
					content.friends.forEach { FriendLine(it) }
				}
		}
	}
}

@Composable
private fun FriendLine(friend: ListeningFriend) {
	Column(modifier = GlanceModifier.fillMaxWidth().padding(top = 8.dp)) {
		Text(
			text = friend.name,
			style = TextStyle(color = if (friend.playing) Green else TextPrimary, fontSize = 13.sp, fontWeight = FontWeight.Bold),
			maxLines = 1,
		)
		Text(
			text = if (friend.playing) friend.track else "${friend.track} · wstrzymane",
			style = TextStyle(color = TextSecondary, fontSize = 12.sp),
			maxLines = 1,
		)
	}
}

@Composable
private fun Note(text: String) {
	Text(
		text = text,
		style = TextStyle(color = TextSecondary, fontSize = 13.sp),
		modifier = GlanceModifier.padding(top = 8.dp),
	)
}
