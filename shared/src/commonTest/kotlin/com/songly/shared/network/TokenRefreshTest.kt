package com.songly.shared.network

import com.songly.shared.config.ApiConfig
import com.songly.shared.model.AuthTokens
import com.songly.shared.model.SonglyApiException
import com.songly.shared.session.InMemoryTokenStorage
import io.ktor.client.engine.mock.MockEngine
import io.ktor.client.engine.mock.respond
import io.ktor.http.HttpHeaders
import io.ktor.http.HttpStatusCode
import io.ktor.http.headersOf
import kotlinx.coroutines.test.runTest
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertNull

class TokenRefreshTest {

	private val tokens = AuthTokens("access", "refresh", "Bearer", 900)

	private suspend fun callWithRefreshAnswering(status: HttpStatusCode, storage: InMemoryTokenStorage): SonglyApiException {
		storage.saveTokens(tokens)
		val engine = MockEngine { request ->
			respond(
				content = "{}",
				status = if (request.url.encodedPath.endsWith("/auth/refresh")) status else HttpStatusCode.Unauthorized,
				headers = headersOf(HttpHeaders.ContentType, "application/json"),
			)
		}
		val client = SonglyApiClient.withEngine(ApiConfig("http://test.local"), storage, engine)
		return assertFailsWith<SonglyApiException> { client.unreadNotificationCount() }
	}

	@Test
	fun serverFailureDuringRefreshKeepsTheSession() = runTest {
		val temporary = listOf(
			HttpStatusCode.TooManyRequests,
			HttpStatusCode.InternalServerError,
			HttpStatusCode.BadGateway,
			HttpStatusCode.ServiceUnavailable,
		)
		for (status in temporary) {
			val storage = InMemoryTokenStorage()
			assertEquals(status.value, callWithRefreshAnswering(status, storage).status)
			assertEquals(tokens, storage.getTokens())
		}
	}

	@Test
	fun rejectedRefreshTokenEndsTheSession() = runTest {
		for (status in listOf(HttpStatusCode.BadRequest, HttpStatusCode.Unauthorized)) {
			val storage = InMemoryTokenStorage()
			assertEquals(401, callWithRefreshAnswering(status, storage).status)
			assertNull(storage.getTokens())
		}
	}
}
