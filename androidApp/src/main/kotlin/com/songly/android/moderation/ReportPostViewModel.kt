package com.songly.android.moderation

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.songly.shared.model.SonglyApiException
import com.songly.shared.network.SonglyApiClient
import kotlinx.coroutines.launch

private const val MAX_DETAILS_LENGTH = 500

data class ReportPostUiState(
	val reason: String? = null,
	val details: String = "",
	val isSubmitting: Boolean = false,
	val errorMessage: String? = null,
	val submitted: Boolean = false,
) {
	val canSubmit: Boolean
		get() = reason != null && details.length <= MAX_DETAILS_LENGTH && !isSubmitting
}

class ReportPostViewModel(
	private val client: SonglyApiClient,
	private val postId: String,
	private val commentId: String? = null,
) : ViewModel() {

	val isComment: Boolean
		get() = commentId != null

	var uiState by mutableStateOf(ReportPostUiState())
		private set

	fun selectReason(reason: String) {
		uiState = uiState.copy(reason = reason, errorMessage = null)
	}

	fun onDetailsChange(value: String) {
		uiState = uiState.copy(details = value, errorMessage = null)
	}

	fun submit() {
		val reason = uiState.reason ?: return
		if (!uiState.canSubmit) return
		uiState = uiState.copy(isSubmitting = true, errorMessage = null)
		viewModelScope.launch {
			uiState = try {
				val details = uiState.details.trim().ifBlank { null }
				if (commentId == null) {
					client.reportPost(postId, reason, details)
				} else {
					client.reportComment(postId, commentId, reason, details)
				}
				uiState.copy(isSubmitting = false, submitted = true)
			} catch (e: SonglyApiException) {
				uiState.copy(isSubmitting = false, errorMessage = reportErrorText(e))
			} catch (e: Exception) {
				uiState.copy(isSubmitting = false, errorMessage = "Brak połączenia z serwerem.")
			}
		}
	}

	private fun reportErrorText(e: SonglyApiException): String = when (e.error?.code) {
		"REPORT_RATE_LIMIT_EXCEEDED" -> "Zgłaszasz za często. Spróbuj ponownie później."
		else -> e.error?.message ?: "Nie udało się zgłosić ${if (isComment) "komentarza" else "posta"} (HTTP ${e.status})"
	}
}

fun reportReasonLabel(reason: String): String = when (reason) {
	"SPAM" -> "Spam"
	"HARASSMENT" -> "Nękanie"
	"HATE_SPEECH" -> "Mowa nienawiści"
	"ILLEGAL_CONTENT" -> "Treść nielegalna"
	"OTHER" -> "Inny powód"
	else -> reason
}
