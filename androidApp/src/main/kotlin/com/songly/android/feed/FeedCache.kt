package com.songly.android.feed

import com.songly.shared.cache.FeedSnapshot
import java.io.File
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

interface FeedCache {
	suspend fun load(): FeedSnapshot?
	suspend fun save(snapshot: FeedSnapshot)
	suspend fun clear()
}

object NoFeedCache : FeedCache {
	override suspend fun load(): FeedSnapshot? = null
	override suspend fun save(snapshot: FeedSnapshot) = Unit
	override suspend fun clear() = Unit
}

class FileFeedCache(private val file: File) : FeedCache {

	override suspend fun load(): FeedSnapshot? = withContext(Dispatchers.IO) {
		if (file.exists()) FeedSnapshot.decode(file.readText()) else null
	}

	override suspend fun save(snapshot: FeedSnapshot) = withContext(Dispatchers.IO) {
		val temp = File(file.parentFile, "${file.name}.tmp")
		temp.writeText(snapshot.encode())
		if (!temp.renameTo(file)) {
			file.writeText(snapshot.encode())
			temp.delete()
		}
		Unit
	}

	override suspend fun clear() = withContext(Dispatchers.IO) {
		file.delete()
		Unit
	}
}
