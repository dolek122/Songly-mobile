package com.songly.android.ui

import android.widget.Toast
import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalUriHandler

@Composable
fun rememberPageOpener(): (String) -> Unit {
	val uriHandler = LocalUriHandler.current
	val context = LocalContext.current
	return { url ->
		runCatching { uriHandler.openUri(url) }.onFailure {
			Toast.makeText(context, "Nie udało się otworzyć strony", Toast.LENGTH_LONG).show()
		}
	}
}
