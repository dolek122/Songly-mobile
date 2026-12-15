package com.songly.android.feed

import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.outlined.CloudOff
import androidx.compose.material.icons.outlined.LibraryMusic
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.songly.android.moderation.ReportPostDialog
import com.songly.android.moderation.ReportPostViewModel
import com.songly.android.moderation.reportThanks
import com.songly.android.ui.Avatar
import com.songly.android.ui.DeletePostDialog
import com.songly.android.ui.EmptyState
import com.songly.android.ui.PostCard
import com.songly.android.ui.SonglyFab
import com.songly.android.ui.SonglyMark
import com.songly.android.ui.TabTopBar
import com.songly.android.ui.announcedWhenChanged
import com.songly.shared.model.FriendNowPlaying
import com.songly.shared.model.Post
import com.songly.shared.util.RelativeTime
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FeedScreen(
	viewModel: FeedViewModel,
	onSessionExpired: () -> Unit,
	onCreatePost: () -> Unit,
	onOpenComments: (String) -> Unit,
	onOpenUserProfile: (String) -> Unit,
	onOpenNotifications: () -> Unit,
	onAccountSuspended: () -> Unit = {},
	onOpenFriendsPresence: () -> Unit = {},
	createReportViewModel: ((postId: String) -> ReportPostViewModel)? = null,
) {
	val state = viewModel.uiState
	val listState = rememberLazyListState()
	val snackbarHostState = remember { SnackbarHostState() }
	val scope = rememberCoroutineScope()
	var reportingPost by remember { mutableStateOf<Post?>(null) }

	val reporting = reportingPost
	if (reporting != null && createReportViewModel != null) {
		val reportViewModel = remember(reporting.id) { createReportViewModel(reporting.id) }
		ReportPostDialog(
			viewModel = reportViewModel,
			onReported = {
				reportingPost = null
				scope.launch { snackbarHostState.showSnackbar(reportThanks(reporting.communityId != null)) }
			},
			onDismiss = { reportingPost = null },
			inCommunity = reporting.communityId != null,
		)
	}

	LaunchedEffect(Unit) {
		viewModel.onScreenShown()
	}

	LaunchedEffect(state.snackbarMessage) {
		val message = state.snackbarMessage ?: return@LaunchedEffect
		viewModel.snackbarShown()
		snackbarHostState.showSnackbar(message)
	}
	LaunchedEffect(state.scrollToTopPending) {
		if (state.scrollToTopPending) {
			listState.scrollToItem(0)
			viewModel.scrolledToTop()
		}
	}

	LaunchedEffect(state.sessionExpired) {
		if (state.sessionExpired) onSessionExpired()
	}
	LaunchedEffect(state.accountSuspended) {
		if (state.accountSuspended) onAccountSuspended()
	}

	val shouldLoadMore by remember {
		derivedStateOf {
			val lastVisible = listState.layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0
			val total = listState.layoutInfo.totalItemsCount
			total > 0 && lastVisible >= total - 3
		}
	}
	LaunchedEffect(shouldLoadMore) {
		if (shouldLoadMore) viewModel.loadNextPage()
	}

	if (state.pendingDeletePostId != null) {
		DeletePostDialog(
			isDeleting = state.isDeleting,
			onConfirm = viewModel::confirmDeletePost,
			onDismiss = viewModel::cancelDeletePost,
		)
	}

	Scaffold(
		containerColor = Color.Transparent,
		topBar = {
			TabTopBar(
				title = { BrandTitle() },
				actions = {
					NotificationsButton(unread = state.unreadNotifications, onClick = onOpenNotifications)
				},
			)
		},
		floatingActionButton = {
			SonglyFab(icon = Icons.Filled.Add, contentDescription = "Nowy post", onClick = onCreatePost)
		},
		snackbarHost = { SnackbarHost(snackbarHostState) },
	) { padding ->
		PullToRefreshBox(
			isRefreshing = state.isRefreshing,
			onRefresh = viewModel::pullToRefresh,
			modifier = Modifier.fillMaxSize().padding(padding),
		) {
			when {
				state.isLoading && state.posts.isEmpty() -> {
					CircularProgressIndicator(modifier = Modifier.align(Alignment.Center))
				}

				state.errorMessage != null -> {
					EmptyState(icon = Icons.Outlined.CloudOff, message = state.errorMessage) {
						Button(onClick = viewModel::refresh) { Text("Spróbuj ponownie") }
					}
				}

				state.isEmpty -> {
					EmptyState(
						icon = Icons.Outlined.LibraryMusic,
						message = "Tu pojawią się Twoje posty i posty znajomych. Zacznij od pierwszego!",
					) {
						Button(onClick = onCreatePost) { Text("Napisz post") }
					}
				}

				else -> {
					LazyColumn(
						state = listState,
						contentPadding = PaddingValues(start = 16.dp, top = 8.dp, end = 16.dp, bottom = 88.dp),
						verticalArrangement = Arrangement.spacedBy(12.dp),
						modifier = Modifier.fillMaxSize(),
					) {
						val savedFeedAt = state.savedFeedAt
						if (state.offline && savedFeedAt != null) {
							item(key = "offline") {
								OfflineBanner(savedAt = savedFeedAt, onRetry = viewModel::pullToRefresh)
							}
						}
						if (state.friendsNowPlaying.isNotEmpty()) {
							item(key = "now-playing") {
								FriendsListeningStrip(
									friends = state.friendsNowPlaying,
									onOpenFriend = onOpenUserProfile,
									onOpenAll = onOpenFriendsPresence,
								)
							}
						}
						items(state.posts, key = { it.id }) { post ->
							PostCard(
								post = post,
								canDelete = post.authorId == state.currentUserId,
								onToggleLike = { viewModel.toggleLike(post) },
								onOpenComments = { onOpenComments(post.id) },
								onToggleShare = { viewModel.toggleShare(post) },
								onDelete = { viewModel.requestDeletePost(post.id) },
								onOpenAuthor = { onOpenUserProfile(post.authorId) },
								onReport = if (createReportViewModel != null && post.authorId != state.currentUserId) {
									{ reportingPost = post }
								} else {
									null
								},
							)
						}
						if (state.isLoadingMore || state.appendErrorMessage != null) {
							item(key = "footer") {
								FeedFooter(
									isLoading = state.isLoadingMore,
									errorMessage = state.appendErrorMessage,
									onRetry = viewModel::retryNextPage,
								)
							}
						}
					}
				}
			}
		}
	}
}

@Composable
private fun BrandTitle() {
	Row(
		verticalAlignment = Alignment.CenterVertically,
		horizontalArrangement = Arrangement.spacedBy(10.dp),
		modifier = Modifier.semantics { heading() },
	) {
		SonglyMark(size = 28.dp)
		Text(text = "Songly", style = MaterialTheme.typography.headlineSmall)
	}
}

@Composable
private fun FriendsListeningStrip(
	friends: List<FriendNowPlaying>,
	onOpenFriend: (String) -> Unit,
	onOpenAll: () -> Unit,
) {
	Column {
		Row(
			modifier = Modifier.fillMaxWidth(),
			verticalAlignment = Alignment.CenterVertically,
		) {
			Text(
				text = "Teraz słuchają",
				style = MaterialTheme.typography.titleLarge,
				modifier = Modifier.weight(1f).semantics { heading() },
			)
			TextButton(onClick = onOpenAll) { Text("Wszyscy") }
		}
		LazyRow(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
			items(friends, key = { it.userId }) { friend ->
				ListeningFriend(friend = friend, onClick = { onOpenFriend(friend.userId) })
			}
		}
	}
}

@Composable
private fun ListeningFriend(friend: FriendNowPlaying, onClick: () -> Unit) {
	val name = friend.displayName ?: "Znajomy"
	val track = friend.status?.title.orEmpty()
	Column(
		modifier = Modifier
			.width(76.dp)
			.clickable(role = Role.Button, onClickLabel = "Otwórz profil", onClick = onClick)
			.semantics(mergeDescendants = true) {}
			.padding(vertical = 4.dp),
		horizontalAlignment = Alignment.CenterHorizontally,
	) {
		Box {
			Avatar(
				displayName = name,
				avatarUrl = friend.avatarUrl,
				size = 64.dp,
				modifier = Modifier
					.border(2.dp, MaterialTheme.colorScheme.primary, CircleShape)
					.padding(4.dp),
			)
			SonglyMark(size = 20.dp, modifier = Modifier.align(Alignment.BottomEnd))
		}
		Text(
			text = name,
			style = MaterialTheme.typography.labelLarge,
			maxLines = 1,
			overflow = TextOverflow.Ellipsis,
			modifier = Modifier.padding(top = 6.dp),
		)
		Text(
			text = track,
			style = MaterialTheme.typography.labelSmall,
			color = MaterialTheme.colorScheme.onSurfaceVariant,
			maxLines = 1,
			overflow = TextOverflow.Ellipsis,
		)
	}
}

@Composable
private fun NotificationsButton(unread: Long, onClick: () -> Unit) {
	val description = if (unread > 0) "Powiadomienia, nieprzeczytane: $unread" else "Powiadomienia"
	IconButton(onClick = onClick, modifier = Modifier.semantics { contentDescription = description }) {
		BadgedBox(
			modifier = Modifier.clearAndSetSemantics {},
			badge = {
				if (unread > 0) {
					Badge(
						containerColor = MaterialTheme.colorScheme.primary,
						contentColor = MaterialTheme.colorScheme.onPrimary,
					) {
						Text(badgeLabel(unread))
					}
				}
			},
		) {
			Icon(Icons.Outlined.Notifications, contentDescription = null)
		}
	}
}

private fun badgeLabel(count: Long): String = if (count > 99) "99+" else count.toString()

@Composable
private fun OfflineBanner(savedAt: String, onRetry: () -> Unit) {
	Card(
		colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant),
		modifier = Modifier.fillMaxWidth(),
	) {
		Row(
			modifier = Modifier.fillMaxWidth().padding(start = 16.dp, top = 4.dp, bottom = 4.dp, end = 4.dp),
			verticalAlignment = Alignment.CenterVertically,
			horizontalArrangement = Arrangement.spacedBy(12.dp),
		) {
			Icon(Icons.Outlined.CloudOff, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
			Text(
				text = "Brak połączenia. Posty z ostatniej wizyty (${RelativeTime.format(savedAt)}).",
				style = MaterialTheme.typography.bodySmall,
				color = MaterialTheme.colorScheme.onSurfaceVariant,
				modifier = Modifier.weight(1f).announcedWhenChanged(),
			)
			TextButton(onClick = onRetry) { Text("Odśwież") }
		}
	}
}

@Composable
private fun FeedFooter(isLoading: Boolean, errorMessage: String?, onRetry: () -> Unit) {
	Box(modifier = Modifier.fillMaxWidth().padding(16.dp), contentAlignment = Alignment.Center) {
		when {
			isLoading -> CircularProgressIndicator(modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
			errorMessage != null -> Column(horizontalAlignment = Alignment.CenterHorizontally) {
				Text(text = errorMessage, style = MaterialTheme.typography.bodySmall)
				TextButton(onClick = onRetry) { Text("Ponów") }
			}
		}
	}
}
